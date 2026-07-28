# Use Ktor for the shared network client

The shared core will use Ktor Client and kotlinx.serialization for business APIs, synchronization, metadata, and server-event contracts, with platform engines supplied by Android now and iOS later. DTOs remain separate from domain models, while durable large-file transfer execution stays platform-specific and is orchestrated through shared download records.
