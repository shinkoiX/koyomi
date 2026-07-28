# Negotiate client and server capabilities explicitly

Mobile clients and Koyomi servers will exchange protocol versions and supported capabilities when connecting. Optional gaps may hide or degrade individual features, while incompatible authentication, synchronization, or reader contracts stop affected work with an upgrade message; clients are not required to preserve indefinite compatibility with undeclared server versions.
