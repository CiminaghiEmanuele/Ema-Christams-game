param location string
param suffix string
param storageName string

var subresources = ['blob', 'queue', 'table']
var tableNames = ['ArcadeState', 'ArcadeRanks']
var storageDnsSuffix = environment().suffixes.storage
var hostRoles = [
  'b7e6dc6d-f1e8-4753-8033-0f276bb0955b' // Host Blob Data Owner; also covers deployment blobs.
  '974c5e8b-45b9-4653-ba55-5f855dd0fb88' // Host Queue Data Contributor.
]

resource identity 'Microsoft.ManagedIdentity/userAssignedIdentities@2023-01-31' = {
  name: 'id-${suffix}'
  location: location
}

resource network 'Microsoft.Network/virtualNetworks@2024-05-01' = {
  name: 'vnet-${suffix}'
  location: location
  properties: {
    addressSpace: {
      addressPrefixes: ['10.91.0.0/24']
    }
  }
}

resource integration 'Microsoft.Network/virtualNetworks/subnets@2024-05-01' = {
  parent: network
  name: 'snet-functions-${suffix}'
  properties: {
    addressPrefix: '10.91.0.0/26'
    delegations: [{
      name: 'deleg-functions-${suffix}'
      properties: {
        serviceName: 'Microsoft.App/environments'
      }
    }]
  }
}

resource endpoints 'Microsoft.Network/virtualNetworks/subnets@2024-05-01' = {
  parent: network
  name: 'snet-endpoints-${suffix}'
  properties: {
    addressPrefix: '10.91.0.64/27'
    privateEndpointNetworkPolicies: 'Disabled'
  }
  dependsOn: [integration]
}

resource storage 'Microsoft.Storage/storageAccounts@2023-05-01' = {
  name: storageName
  location: location
  kind: 'StorageV2'
  sku: {
    name: 'Standard_LRS'
  }
  properties: {
    publicNetworkAccess: 'Disabled'
    allowBlobPublicAccess: false
    allowSharedKeyAccess: false
    supportsHttpsTrafficOnly: true
    minimumTlsVersion: 'TLS1_2'
    networkAcls: {
      bypass: 'None'
      defaultAction: 'Deny'
    }
  }
}

resource blobs 'Microsoft.Storage/storageAccounts/blobServices@2023-05-01' = {
  parent: storage
  name: 'default'
  properties: {
    deleteRetentionPolicy: {
      enabled: true
      days: 7
    }
  }
}

resource deployContainer 'Microsoft.Storage/storageAccounts/blobServices/containers@2023-05-01' = {
  parent: blobs
  name: 'deploy'
  properties: {
    publicAccess: 'None'
  }
}

resource tables 'Microsoft.Storage/storageAccounts/tableServices@2023-05-01' existing = {
  parent: storage
  name: 'default'
}

resource arcadeTables 'Microsoft.Storage/storageAccounts/tableServices/tables@2023-05-01' = [for name in tableNames: {
  parent: tables
  name: name
}]

resource storageRoles 'Microsoft.Authorization/roleAssignments@2022-04-01' = [for role in hostRoles: {
  scope: storage
  name: guid(storage.id, identity.id, role)
  properties: {
    principalId: identity.properties.principalId
    principalType: 'ServicePrincipal'
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', role)
  }
}]

var tableRole = '0a9a7e1f-b9d0-4cc4-a60d-0319b160aaa3'
resource tableRoles 'Microsoft.Authorization/roleAssignments@2022-04-01' = [for (name, i) in tableNames: {
  scope: arcadeTables[i]
  name: guid(arcadeTables[i].id, identity.id, tableRole)
  properties: {
    principalId: identity.properties.principalId
    principalType: 'ServicePrincipal'
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', tableRole)
  }
}]

resource zones 'Microsoft.Network/privateDnsZones@2024-06-01' = [for service in subresources: {
  name: 'privatelink.${service}.${storageDnsSuffix}'
  location: 'global'
}]

resource links 'Microsoft.Network/privateDnsZones/virtualNetworkLinks@2024-06-01' = [for (service, i) in subresources: {
  parent: zones[i]
  name: 'link-${service}-${suffix}'
  location: 'global'
  properties: {
    registrationEnabled: false
    virtualNetwork: {
      id: network.id
    }
  }
}]

resource privateEndpoints 'Microsoft.Network/privateEndpoints@2024-05-01' = [for service in subresources: {
  name: 'pep-${service}-${suffix}'
  location: location
  properties: {
    customNetworkInterfaceName: 'nic-${service}-${suffix}'
    subnet: {
      id: endpoints.id
    }
    privateLinkServiceConnections: [{
      name: 'plsc-${service}-${suffix}'
      properties: {
        privateLinkServiceId: storage.id
        groupIds: [service]
      }
    }]
  }
}]

resource zoneGroups 'Microsoft.Network/privateEndpoints/privateDnsZoneGroups@2024-05-01' = [for (service, i) in subresources: {
  parent: privateEndpoints[i]
  name: 'zg-${service}-${suffix}'
  properties: {
    privateDnsZoneConfigs: [{
      name: service
      properties: {
        privateDnsZoneId: zones[i].id
      }
    }]
  }
}]

output deploymentContainerUrl string = '${storage.properties.primaryEndpoints.blob}${deployContainer.name}'
output integrationSubnetId string = integration.id
output identityId string = identity.id
output identityClientId string = identity.properties.clientId
output identityPrincipalId string = identity.properties.principalId
