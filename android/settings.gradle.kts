pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}

dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}

rootProject.name = "KoyomiAndroid"

include(":app")
include(":core:designsystem")
include(":feature:catalog")
include(":feature:home")
include(":feature:reader")
include(":feature:settings")
include(":shared")
