package app.koyomi.shared.sync

import app.koyomi.shared.catalog.CatalogRepository
import app.koyomi.shared.network.KoyomiApiClient
import app.koyomi.shared.network.CompatibilityDto

class IncompatibleServerException(message: String) : Exception(message)

class CatalogSyncService(
    private val apiClient: KoyomiApiClient,
    private val catalogRepository: CatalogRepository,
    private val serverId: String,
) {
    suspend fun negotiate(): CompatibilityDto {
        val compatibility = apiClient.getCompatibility()
        if (
            clientProtocolVersion !in
            compatibility.minimumClientProtocolVersion..compatibility.protocolVersion
        ) {
            throw IncompatibleServerException("This server is not compatible with this app version.")
        }
        if ("catalog-snapshot-v2" !in compatibility.capabilities) {
            throw IncompatibleServerException("The server does not support mobile catalog sync.")
        }
        return compatibility
    }

    suspend fun synchronize() {
        val compatibility = negotiate()
        catalogRepository.replace(
            serverId = serverId,
            payload = apiClient.getCatalog(),
            synchronizedAt = compatibility.serverTime,
        )
    }

    private companion object {
        const val clientProtocolVersion = 2
    }
}
