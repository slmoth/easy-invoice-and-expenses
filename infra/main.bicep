// Starting-point IaC for deploying this app to Azure Container Apps with
// Azure Database for PostgreSQL Flexible Server (Burstable tier — the
// cheapest configuration suitable for this app's scale). Treat this as a
// template to review and adjust, not a black box: run
//   az deployment group what-if -g <rg> -f infra/main.bicep --parameters ...
// before applying it for real.
//
// This intentionally does NOT provision Azure AD / Entra external ID or any
// other identity provider — auth is handled inside the app itself
// (NextAuth credentials + bcrypt), so there's nothing extra to provision or
// pay for there.

@description('Short, unique name used as a prefix for all resources, e.g. "inv".')
param namePrefix string = 'inv'

@description('Azure region for all resources.')
param location string = resourceGroup().location

@description('Administrator login for the PostgreSQL server.')
param dbAdminUser string = 'invoiceadmin'

@secure()
@description('Administrator password for the PostgreSQL server.')
param dbAdminPassword string

@secure()
@description('Value for NEXTAUTH_SECRET (generate with: openssl rand -base64 32).')
param nextAuthSecret string

@description('Container image to deploy, e.g. "myregistry.azurecr.io/easy-invoice:latest". Leave as the placeholder for the first deployment; the container app can be updated later once an image has been pushed.')
param containerImage string = 'mcr.microsoft.com/k8se/quickstart:latest'

var resourceToken = uniqueString(resourceGroup().id)
var containerAppName = '${namePrefix}-app-${resourceToken}'
var envName = '${namePrefix}-env-${resourceToken}'
var logAnalyticsName = '${namePrefix}-logs-${resourceToken}'
var registryName = replace('${namePrefix}acr${resourceToken}', '-', '')
var dbServerName = '${namePrefix}-pg-${resourceToken}'
var dbName = 'invoicing'

resource registry 'Microsoft.ContainerRegistry/registries@2023-11-01-preview' = {
  name: registryName
  location: location
  sku: { name: 'Basic' }
  properties: {
    adminUserEnabled: true
  }
}

resource logAnalytics 'Microsoft.OperationalInsights/workspaces@2022-10-01' = {
  name: logAnalyticsName
  location: location
  properties: {
    sku: { name: 'PerGB2018' }
    retentionInDays: 30
  }
}

resource containerAppEnv 'Microsoft.App/managedEnvironments@2023-05-01' = {
  name: envName
  location: location
  properties: {
    appLogsConfiguration: {
      destination: 'log-analytics'
      logAnalyticsConfiguration: {
        customerId: logAnalytics.properties.customerId
        sharedKey: logAnalytics.listKeys().primarySharedKey
      }
    }
  }
}

// Burstable B1ms: 1 vCore / 2GB RAM — the cheapest tier that supports the
// server-side extensions Prisma needs, and comfortably enough for a few
// hundred invoices a month.
resource dbServer 'Microsoft.DBforPostgreSQL/flexibleServers@2023-06-01-preview' = {
  name: dbServerName
  location: location
  sku: {
    name: 'Standard_B1ms'
    tier: 'Burstable'
  }
  properties: {
    version: '16'
    administratorLogin: dbAdminUser
    administratorLoginPassword: dbAdminPassword
    storage: {
      storageSizeGB: 32
    }
    backup: {
      backupRetentionDays: 7
      geoRedundantBackup: 'Disabled'
    }
    highAvailability: {
      mode: 'Disabled'
    }
  }
}

resource dbDatabase 'Microsoft.DBforPostgreSQL/flexibleServers/databases@2023-06-01-preview' = {
  parent: dbServer
  name: dbName
}

// Allows Azure services (including this Container App) to reach the DB.
// Fine at this scale; lock down to specific outbound IPs/VNet integration
// if you outgrow the "few hundred invoices/month" assumption.
resource dbFirewallAzure 'Microsoft.DBforPostgreSQL/flexibleServers/firewallRules@2023-06-01-preview' = {
  parent: dbServer
  name: 'AllowAzureServices'
  properties: {
    startIpAddress: '0.0.0.0'
    endIpAddress: '0.0.0.0'
  }
}

var databaseUrl = 'postgresql://${dbAdminUser}:${dbAdminPassword}@${dbServer.properties.fullyQualifiedDomainName}:5432/${dbName}?sslmode=require'

resource containerApp 'Microsoft.App/containerApps@2023-05-01' = {
  name: containerAppName
  location: location
  properties: {
    managedEnvironmentId: containerAppEnv.id
    configuration: {
      ingress: {
        external: true
        targetPort: 3000
        transport: 'auto'
      }
      registries: [
        {
          server: registry.properties.loginServer
          username: registry.listCredentials().username
          passwordSecretRef: 'registry-password'
        }
      ]
      secrets: [
        { name: 'registry-password', value: registry.listCredentials().passwords[0].value }
        { name: 'database-url', value: databaseUrl }
        { name: 'nextauth-secret', value: nextAuthSecret }
      ]
    }
    template: {
      containers: [
        {
          name: 'app'
          image: containerImage
          resources: {
            cpu: json('0.5')
            memory: '1Gi'
          }
          env: [
            { name: 'DATABASE_URL', secretRef: 'database-url' }
            { name: 'NEXTAUTH_SECRET', secretRef: 'nextauth-secret' }
            { name: 'NEXTAUTH_URL', value: 'https://${containerAppName}.${containerAppEnv.properties.defaultDomain}' }
          ]
        }
      ]
      scale: {
        minReplicas: 0
        maxReplicas: 2
      }
    }
  }
}

output containerAppUrl string = 'https://${containerAppName}.${containerAppEnv.properties.defaultDomain}'
output registryLoginServer string = registry.properties.loginServer
output dbServerFqdn string = dbServer.properties.fullyQualifiedDomainName
