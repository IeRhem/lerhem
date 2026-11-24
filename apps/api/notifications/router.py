from datetime import datetime
from uuid import UUID
from ninja import Router, Schema
from django.shortcuts import get_object_or_404

from config.auth import jwt_auth
from .models import Notification

router = Router(tags=["Notifications"], auth=jwt_auth)


class NotificationOut(Schema):
    id: UUID
    category: str
    severity: str
    title: str
    body: str
    action_url: str
    is_read: bool
    channels_delivered: list[str]
    created_at: datetime


@router.get("", response=list[NotificationOut], operation_id="listNotifications")
def list_notifications(request):
    return list(Notification.objects.filter(recipient=request.auth)[:50])


@router.post(
    "/{notification_id}/read",
    response=NotificationOut,
    operation_id="markNotificationRead",
)
def mark_notification_read(request, notification_id: UUID):
    notification = get_object_or_404(
        Notification,
        id=notification_id,
        recipient=request.auth,
    )
    if not notification.is_read:
        notification.is_read = True
        notification.save(update_fields=["is_read"])
    return notification
