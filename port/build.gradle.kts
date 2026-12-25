plugins {
    alias(libs.plugins.kotlin.jvm)
    application
}
dependencies {
    implementation(project(":library"))
    implementation(libs.jackson.module.kotlin)
    implementation(libs.kotlinx.coroutines.core)
    implementation(libs.kotlinx.atomicfu)
}
application { mainClass.set("lume.MainKt") }
