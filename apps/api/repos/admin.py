from django.contrib import admin
from .models import (
    EndpointMonitor,
    PackageDependency,
    SecurityAlert,
    TrackedRepository,
)

admin.site.register(TrackedRepository)
admin.site.register(PackageDependency)
admin.site.register(SecurityAlert)
admin.site.register(EndpointMonitor)
