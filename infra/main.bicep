targetScope = 'resourceGroup'

@allowed(['italynorth', 'westeurope'])
param backendLocation string = 'italynorth'

param enableInsights bool = true

var backendRegion = backendLocation == 'italynorth' ? 'itn' : 'weu'
var suffix = 'emaxmas-prod-${backendRegion}-001'
var webLocation = 'westeurope'
var storageName = 'stemaxmasprod${backendRegion}001'

module data 'modules/data.bicep' = {
  name: 'deploy-data-${suffix}'
  params: {
    location: backendLocation
    suffix: suffix
    storageName: storageName
  }
}

module app 'modules/app.bicep' = {
  name: 'deploy-app-${suffix}'
  params: {
    location: backendLocation
    suffix: suffix
    storageName: storageName
    deploymentContainerUrl: data.outputs.deploymentContainerUrl
    integrationSubnetId: data.outputs.integrationSubnetId
    identityId: data.outputs.identityId
    identityClientId: data.outputs.identityClientId
    identityPrincipalId: data.outputs.identityPrincipalId
    enableInsights: enableInsights
  }
}

resource web 'Microsoft.Web/staticSites@2024-11-01' = {
  name: 'stapp-emaxmas-prod-weu-001'
  location: webLocation
  sku: {
    name: 'Standard'
    tier: 'Standard'
  }
  properties: {
    provider: 'Custom'
    allowConfigFileUpdates: true
  }
}

output webName string = web.name
output webUrl string = 'https://${web.properties.defaultHostname}'
output functionName string = app.outputs.functionName
output functionId string = app.outputs.functionId
output backendLocation string = backendLocation
