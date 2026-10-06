# Per-repo fleet start config for audiotool-nexus-mcp
# Edit ports/backend target here - start.ps1 is fleet-standard.
@{
    Name         = 'audiotool-nexus-mcp'
    BackendPort  = 11172
    FrontendPort = 11224
    HealthPath   = '/api/health'
    WebRoot      = 'webapp'
    Backend = @{
        Kind          = 'uvicorn'
        UvicornTarget = 'audiotool_nexus_mcp.server:app'
        SyncExtras    = @('dev')
        SyncOnStart   = $true
        Env           = @{ WEB_PORT = '11172' }
    }
    Frontend = @{
        Kind           = 'vite-npm'
        PackageManager = 'npm'
        PortEnvVar     = 'VITE_PORT'
        ApiTargetEnv   = 'VITE_API_TARGET'
    }
}
