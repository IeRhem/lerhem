from datetime import date, datetime, time
from uuid import UUID
from django.db import transaction
from django.db.models import Q
from django.shortcuts import get_object_or_404
from ninja import Field, Router, Schema
from ninja.errors import HttpError
from pydantic import ConfigDict

from config.auth import admin_auth
from .router import AdminTaskOut, TaskUpdateIn, _serialize_admin_task
from .models import (
    Milestone,
    PlanGoal,
    PlanPeriod,
    PlanStatus,
    Project,
    Subtask,
    Task,
    TaskCategory,
    TaskPriority,
    TaskStatus,
)

admin_tasks_router = Router(auth=admin_auth, tags=["Admin Tasks & Plans"])


# ---------------------------------------------------------------------------
# Schemas (Mobile-friendly, ISO dates/times, nested subtask DAG edges)
# ---------------------------------------------------------------------------


class SubtaskOut(Schema):
    id: UUID
    task_id: UUID
    depends_on_id: UUID | None
    title: str
    notes: str
    status: str
    duration_minutes: int
    order: int
    created_at: datetime
    updated_at: datetime


class SubtaskCreateIn(Schema):
    model_config = ConfigDict(extra="forbid")

    title: str = Field(..., min_length=1, max_length=220)
    notes: str = ""
    status: str = TaskStatus.BACKLOG
    duration_minutes: int = Field(default=30, ge=5, le=1440)
    depends_on_id: UUID | None = None
    order: int | None = None


class SubtaskUpdateIn(Schema):
    model_config = ConfigDict(extra="forbid")

    title: str | None = None
    notes: str | None = None
    status: str | None = None
    duration_minutes: int | None = Field(default=None, ge=5, le=1440)
    depends_on_id: UUID | None = None
    clear_depends_on: bool = False
    order: int | None = None


class TaskDetailOut(Schema):
    id: UUID
    project_id: UUID | None
    project_name: str
    organization_name: str
    milestone_id: UUID | None
    plan_goal_id: UUID | None
    plan_goal_title: str
    title: str
    description: str
    status: str
    priority: str
    category: str
    is_client_visible: bool
    internal_notes: str
    scheduled_date: date | None
    start_time: time | None
    duration_minutes: int
    due_date: date | None
    subtasks: list[SubtaskOut] = Field(default_factory=list)
    subtasks_done: int = 0
    subtasks_total: int = 0
    created_at: datetime
    updated_at: datetime


class StandaloneTaskCreateIn(Schema):
    model_config = ConfigDict(extra="forbid")

    project_id: UUID | None = None
    milestone_id: UUID | None = None
    plan_goal_id: UUID | None = None
    title: str = Field(..., min_length=1, max_length=220)
    description: str = ""
    status: str = TaskStatus.BACKLOG
    priority: str = TaskPriority.MEDIUM
    category: str = TaskCategory.BUILD
    is_client_visible: bool = False
    internal_notes: str = ""
    scheduled_date: date | None = None
    start_time: time | None = None
    duration_minutes: int = Field(default=60, ge=5, le=1440)
    due_date: date | None = None


class StandaloneTaskUpdateIn(Schema):
    model_config = ConfigDict(extra="forbid")

    project_id: UUID | None = None
    clear_project: bool = False
    milestone_id: UUID | None = None
    plan_goal_id: UUID | None = None
    clear_plan_goal: bool = False
    title: str | None = None
    description: str | None = None
    status: str | None = None
    priority: str | None = None
    category: str | None = None
    is_client_visible: bool | None = None
    internal_notes: str | None = None
    scheduled_date: date | None = None
    clear_scheduled_date: bool = False
    start_time: time | None = None
    clear_start_time: bool = False
    duration_minutes: int | None = Field(default=None, ge=5, le=1440)
    due_date: date | None = None
    clear_due_date: bool = False


class PlanGoalOut(Schema):
    id: UUID
    parent_id: UUID | None
    parent_title: str
    title: str
    description: str
    period_type: str
    period_start: date
    period_end: date
    category: str
    status: str
    tasks_total: int = 0
    tasks_done: int = 0
    progress_percent: int = 0
    created_at: datetime
    updated_at: datetime


class PlanGoalCreateIn(Schema):
    model_config = ConfigDict(extra="forbid")

    parent_id: UUID | None = None
    title: str = Field(..., min_length=2, max_length=200)
    description: str = ""
    period_type: str = PlanPeriod.WEEKLY
    period_start: date
    period_end: date
    category: str = TaskCategory.BUILD
    status: str = PlanStatus.ACTIVE


class PlanGoalUpdateIn(Schema):
    model_config = ConfigDict(extra="forbid")

    parent_id: UUID | None = None
    clear_parent: bool = False
    title: str | None = None
    description: str | None = None
    period_type: str | None = None
    period_start: date | None = None
    period_end: date | None = None
    category: str | None = None
    status: str | None = None


# ---------------------------------------------------------------------------
# Serializers & Validators
# ---------------------------------------------------------------------------


def _serialize_subtask(st: Subtask) -> SubtaskOut:
    return SubtaskOut(
        id=st.id,
        task_id=st.task_id,
        depends_on_id=st.depends_on_id,
        title=st.title,
        notes=st.notes,
        status=st.status,
        duration_minutes=st.duration_minutes,
        order=st.order,
        created_at=st.created_at,
        updated_at=st.updated_at,
    )


def _serialize_task(task: Task) -> TaskDetailOut:
    subtasks = list(task.subtasks.all())
    done_count = sum(1 for st in subtasks if st.status == TaskStatus.DONE)
    return TaskDetailOut(
        id=task.id,
        project_id=task.project_id,
        project_name=task.project.name if task.project_id and task.project else "",
        organization_name=(
            task.project.organization.name
            if task.project_id and task.project and task.project.organization_id
            else ""
        ),
        milestone_id=task.milestone_id,
        plan_goal_id=task.plan_goal_id,
        plan_goal_title=(
            task.plan_goal.title if task.plan_goal_id and task.plan_goal else ""
        ),
        title=task.title,
        description=task.description,
        status=task.status,
        priority=task.priority,
        category=task.category,
        is_client_visible=task.is_client_visible,
        internal_notes=task.internal_notes,
        scheduled_date=task.scheduled_date,
        start_time=task.start_time,
        duration_minutes=task.duration_minutes,
        due_date=task.due_date,
        subtasks=[_serialize_subtask(st) for st in subtasks],
        subtasks_done=done_count,
        subtasks_total=len(subtasks),
        created_at=task.created_at,
        updated_at=task.updated_at,
    )


def _serialize_plan(plan: PlanGoal) -> PlanGoalOut:
    tasks = list(plan.tasks.all())
    total = len(tasks)
    done = sum(1 for t in tasks if t.status == TaskStatus.DONE)
    if total > 0:
        progress = round((done / total) * 100)
    elif plan.status == PlanStatus.COMPLETED:
        progress = 100
    else:
        progress = 0
    return PlanGoalOut(
        id=plan.id,
        parent_id=plan.parent_id,
        parent_title=plan.parent.title if plan.parent_id and plan.parent else "",
        title=plan.title,
        description=plan.description,
        period_type=plan.period_type,
        period_start=plan.period_start,
        period_end=plan.period_end,
        category=plan.category,
        status=plan.status,
        tasks_total=total,
        tasks_done=done,
        progress_percent=progress,
        created_at=plan.created_at,
        updated_at=plan.updated_at,
    )


def _validate_choice(value: str, choices_cls, label: str) -> str:
    if value not in choices_cls.values:
        raise HttpError(400, f"Invalid {label}: {value}")
    return value


def _creates_subtask_cycle(subtask: Subtask, candidate_parent: Subtask) -> bool:
    if candidate_parent.id == subtask.id:
        return True
    seen: set[UUID] = {subtask.id}
    curr = candidate_parent
    while curr is not None:
        if curr.id in seen:
            return True
        seen.add(curr.id)
        curr = curr.depends_on
    return False


def _tasks_queryset():
    return Task.objects.select_related(
        "project", "project__organization", "plan_goal"
    ).prefetch_related("subtasks")


# ---------------------------------------------------------------------------
# Task Endpoints
# ---------------------------------------------------------------------------


@admin_tasks_router.get(
    "/tasks",
    response=list[TaskDetailOut],
    operation_id="adminListTasks",
)
def admin_list_tasks(
    request,
    day: date | None = None,
    start_date: date | None = None,
    end_date: date | None = None,
    project_id: UUID | None = None,
    plan_goal_id: UUID | None = None,
    category: str | None = None,
    status: str | None = None,
    priority: str | None = None,
    q: str | None = None,
):
    qs = _tasks_queryset()
    if day is not None:
        qs = qs.filter(
            Q(scheduled_date=day) | Q(scheduled_date__isnull=True, due_date=day)
        )
    if start_date is not None:
        qs = qs.filter(
            Q(scheduled_date__gte=start_date)
            | Q(scheduled_date__isnull=True, due_date__gte=start_date)
        )
    if end_date is not None:
        qs = qs.filter(
            Q(scheduled_date__lte=end_date)
            | Q(scheduled_date__isnull=True, due_date__lte=end_date)
        )
    if project_id is not None:
        qs = qs.filter(project_id=project_id)
    if plan_goal_id is not None:
        qs = qs.filter(plan_goal_id=plan_goal_id)
    if category:
        qs = qs.filter(category=category)
    if status:
        qs = qs.filter(status=status)
    if priority:
        qs = qs.filter(priority=priority)
    if q:
        term = q.strip()
        if term:
            qs = qs.filter(
                Q(title__icontains=term)
                | Q(description__icontains=term)
                | Q(project__name__icontains=term)
            )
    return [_serialize_task(t) for t in qs]


@admin_tasks_router.post(
    "/tasks",
    response={201: TaskDetailOut},
    operation_id="adminCreateTaskStandalone",
)
def admin_create_task_standalone(request, payload: StandaloneTaskCreateIn):
    _validate_choice(payload.status, TaskStatus, "status")
    _validate_choice(payload.priority, TaskPriority, "priority")
    _validate_choice(payload.category, TaskCategory, "category")

    project = (
        get_object_or_404(Project, id=payload.project_id)
        if payload.project_id
        else None
    )
    milestone = None
    if payload.milestone_id:
        if not project:
            raise HttpError(400, "Milestone requires a linked project.")
        milestone = get_object_or_404(
            Milestone, id=payload.milestone_id, project=project
        )
    plan_goal = (
        get_object_or_404(PlanGoal, id=payload.plan_goal_id)
        if payload.plan_goal_id
        else None
    )

    scheduled_date = payload.scheduled_date or payload.due_date

    task = Task.objects.create(
        project=project,
        milestone=milestone,
        plan_goal=plan_goal,
        title=payload.title.strip(),
        description=payload.description.strip(),
        status=payload.status,
        priority=payload.priority,
        category=payload.category,
        is_client_visible=payload.is_client_visible if project else False,
        internal_notes=payload.internal_notes.strip(),
        scheduled_date=scheduled_date,
        start_time=payload.start_time,
        duration_minutes=payload.duration_minutes,
        due_date=payload.due_date or scheduled_date,
    )
    task = _tasks_queryset().get(id=task.id)
    return 201, _serialize_task(task)


@admin_tasks_router.get(
    "/tasks/{task_id}",
    response=TaskDetailOut,
    operation_id="adminGetTask",
)
def admin_get_task(request, task_id: UUID):
    task = get_object_or_404(_tasks_queryset(), id=task_id)
    return _serialize_task(task)


@admin_tasks_router.patch(
    "/tasks/{task_id}",
    response=AdminTaskOut,
    operation_id="adminUpdateTask",
)
def admin_update_task(request, task_id: UUID, payload: TaskUpdateIn):
    task = get_object_or_404(Task, id=task_id)
    updates = payload.dict(exclude_unset=True)
    if "status" in updates and updates["status"] not in TaskStatus.values:
        raise HttpError(400, f"Invalid task status '{updates['status']}'.")
    if "priority" in updates and updates["priority"] not in TaskPriority.values:
        raise HttpError(400, f"Invalid task priority '{updates['priority']}'.")
    if "milestone_id" in updates:
        milestone_id = updates.pop("milestone_id")
        if milestone_id:
            if not task.project_id:
                raise HttpError(400, "Milestone requires a linked project.")
            task.milestone = get_object_or_404(
                Milestone, id=milestone_id, project=task.project
            )
        else:
            task.milestone = None
    for field, value in updates.items():
        setattr(task, field, value)
    if not task.project_id:
        task.is_client_visible = False
    task.save()
    task = Task.objects.prefetch_related("comments__author").get(id=task.id)
    return _serialize_admin_task(task)


@admin_tasks_router.delete(
    "/tasks/{task_id}",
    response={204: None},
    operation_id="adminDeleteTask",
)
def admin_delete_task(request, task_id: UUID):
    task = get_object_or_404(Task, id=task_id)
    task.delete()
    return 204, None


@admin_tasks_router.patch(
    "/tasks/{task_id}/details",
    response=TaskDetailOut,
    operation_id="adminPatchTaskDetails",
)
def admin_patch_task_details(
    request, task_id: UUID, payload: StandaloneTaskUpdateIn
):
    task = get_object_or_404(Task.objects.select_related("milestone"), id=task_id)
    data = payload.model_dump(exclude_unset=True)

    if "status" in data and data["status"] is not None:
        _validate_choice(data["status"], TaskStatus, "status")
        task.status = data["status"]
    if "priority" in data and data["priority"] is not None:
        _validate_choice(data["priority"], TaskPriority, "priority")
        task.priority = data["priority"]
    if "category" in data and data["category"] is not None:
        _validate_choice(data["category"], TaskCategory, "category")
        task.category = data["category"]

    project_changed = False
    if data.get("clear_project"):
        if task.project_id is not None:
            project_changed = True
        task.project = None
        task.milestone = None
        task.is_client_visible = False
    elif "project_id" in data:
        if data["project_id"] is None:
            if task.project_id is not None:
                project_changed = True
            task.project = None
            task.milestone = None
            task.is_client_visible = False
        else:
            new_project = get_object_or_404(Project, id=data["project_id"])
            if task.project_id != new_project.id:
                project_changed = True
            task.project = new_project

    if "milestone_id" in data:
        if data["milestone_id"] is None:
            task.milestone = None
        else:
            if task.project_id is None:
                raise HttpError(400, "Milestone requires a linked project.")
            task.milestone = get_object_or_404(
                Milestone, id=data["milestone_id"], project_id=task.project_id
            )
    elif project_changed and task.milestone_id is not None:
        if task.project_id is None or (
            task.milestone is not None and task.milestone.project_id != task.project_id
        ):
            task.milestone = None

    if data.get("clear_plan_goal"):
        task.plan_goal = None
    elif "plan_goal_id" in data and data["plan_goal_id"] is not None:
        task.plan_goal = get_object_or_404(PlanGoal, id=data["plan_goal_id"])

    if data.get("clear_scheduled_date"):
        task.scheduled_date = None
    elif "scheduled_date" in data:
        task.scheduled_date = data["scheduled_date"]

    if data.get("clear_start_time"):
        task.start_time = None
    elif "start_time" in data:
        task.start_time = data["start_time"]

    if data.get("clear_due_date"):
        task.due_date = None
    elif "due_date" in data:
        task.due_date = data["due_date"]

    for field in (
        "title",
        "description",
        "is_client_visible",
        "internal_notes",
        "duration_minutes",
    ):
        if field in data and data[field] is not None:
            val = data[field].strip() if isinstance(data[field], str) else data[field]
            setattr(task, field, val)

    if not task.project_id:
        task.is_client_visible = False

    task.save()
    task = _tasks_queryset().get(id=task.id)
    return _serialize_task(task)


# ---------------------------------------------------------------------------
# Subtask Node Graph Endpoints
# ---------------------------------------------------------------------------


@admin_tasks_router.post(
    "/tasks/{task_id}/subtasks",
    response={201: SubtaskOut},
    operation_id="adminCreateSubtask",
)
def admin_create_subtask(request, task_id: UUID, payload: SubtaskCreateIn):
    task = get_object_or_404(Task, id=task_id)
    _validate_choice(payload.status, TaskStatus, "status")

    depends_on = None
    if payload.depends_on_id:
        depends_on = get_object_or_404(
            Subtask, id=payload.depends_on_id, task=task
        )

    order = (
        payload.order
        if payload.order is not None
        else task.subtasks.count()
    )

    subtask = Subtask.objects.create(
        task=task,
        depends_on=depends_on,
        title=payload.title.strip(),
        notes=payload.notes.strip(),
        status=payload.status,
        duration_minutes=payload.duration_minutes,
        order=order,
    )
    return 201, _serialize_subtask(subtask)


@admin_tasks_router.patch(
    "/subtasks/{subtask_id}",
    response=SubtaskOut,
    operation_id="adminUpdateSubtask",
)
def admin_update_subtask(request, subtask_id: UUID, payload: SubtaskUpdateIn):
    data = payload.model_dump(exclude_unset=True)

    if "status" in data and data["status"] is not None:
        _validate_choice(data["status"], TaskStatus, "status")

    with transaction.atomic():
        subtask_ref = get_object_or_404(Subtask.objects.only("id", "task_id"), id=subtask_id)
        # Lock owning task row to serialize concurrent subtask DAG edits
        get_object_or_404(Task.objects.select_for_update(), id=subtask_ref.task_id)
        subtask = get_object_or_404(Subtask, id=subtask_id)

        if "status" in data and data["status"] is not None:
            subtask.status = data["status"]

        if data.get("clear_depends_on"):
            subtask.depends_on = None
        elif "depends_on_id" in data and data["depends_on_id"] is not None:
            candidate = get_object_or_404(
                Subtask, id=data["depends_on_id"], task_id=subtask.task_id
            )
            if _creates_subtask_cycle(subtask, candidate):
                raise HttpError(400, "Circular subtask dependency is not allowed.")
            subtask.depends_on = candidate

        for field in ("title", "notes", "duration_minutes", "order"):
            if field in data and data[field] is not None:
                val = data[field].strip() if isinstance(data[field], str) else data[field]
                setattr(subtask, field, val)

        subtask.save()
    return _serialize_subtask(subtask)


@admin_tasks_router.delete(
    "/subtasks/{subtask_id}",
    response={204: None},
    operation_id="adminDeleteSubtask",
)
def admin_delete_subtask(request, subtask_id: UUID):
    subtask = get_object_or_404(Subtask, id=subtask_id)
    subtask.delete()
    return 204, None


# ---------------------------------------------------------------------------
# Weekly / Monthly / Yearly Plan Goal Endpoints
# ---------------------------------------------------------------------------


@admin_tasks_router.get(
    "/plans",
    response=list[PlanGoalOut],
    operation_id="adminListPlans",
)
def admin_list_plans(request, period_type: str | None = None):
    qs = PlanGoal.objects.select_related("parent").prefetch_related("tasks")
    if period_type:
        _validate_choice(period_type, PlanPeriod, "period_type")
        qs = qs.filter(period_type=period_type)
    return [_serialize_plan(p) for p in qs]


@admin_tasks_router.post(
    "/plans",
    response={201: PlanGoalOut},
    operation_id="adminCreatePlan",
)
def admin_create_plan(request, payload: PlanGoalCreateIn):
    _validate_choice(payload.period_type, PlanPeriod, "period_type")
    _validate_choice(payload.category, TaskCategory, "category")
    _validate_choice(payload.status, PlanStatus, "status")
    if payload.period_end < payload.period_start:
        raise HttpError(400, "period_end must be on or after period_start.")

    parent = (
        get_object_or_404(PlanGoal, id=payload.parent_id)
        if payload.parent_id
        else None
    )
    plan = PlanGoal.objects.create(
        parent=parent,
        title=payload.title.strip(),
        description=payload.description.strip(),
        period_type=payload.period_type,
        period_start=payload.period_start,
        period_end=payload.period_end,
        category=payload.category,
        status=payload.status,
    )
    plan = PlanGoal.objects.select_related("parent").prefetch_related("tasks").get(
        id=plan.id
    )
    return 201, _serialize_plan(plan)


@admin_tasks_router.patch(
    "/plans/{plan_id}",
    response=PlanGoalOut,
    operation_id="adminUpdatePlan",
)
def admin_update_plan(request, plan_id: UUID, payload: PlanGoalUpdateIn):
    plan = get_object_or_404(PlanGoal, id=plan_id)
    data = payload.model_dump(exclude_unset=True)

    if "period_type" in data and data["period_type"] is not None:
        _validate_choice(data["period_type"], PlanPeriod, "period_type")
        plan.period_type = data["period_type"]
    if "category" in data and data["category"] is not None:
        _validate_choice(data["category"], TaskCategory, "category")
        plan.category = data["category"]
    if "status" in data and data["status"] is not None:
        _validate_choice(data["status"], PlanStatus, "status")
        plan.status = data["status"]

    if data.get("clear_parent"):
        plan.parent = None
    elif "parent_id" in data and data["parent_id"] is not None:
        if data["parent_id"] == plan.id:
            raise HttpError(400, "A plan cannot be its own parent.")
        candidate_parent = get_object_or_404(PlanGoal, id=data["parent_id"])
        seen: set[UUID] = {plan.id}
        curr: PlanGoal | None = candidate_parent
        while curr is not None:
            if curr.id in seen:
                raise HttpError(400, "Circular plan hierarchy is not allowed.")
            seen.add(curr.id)
            curr = curr.parent
        plan.parent = candidate_parent

    for field in ("title", "description", "period_start", "period_end"):
        if field in data and data[field] is not None:
            val = data[field].strip() if isinstance(data[field], str) else data[field]
            setattr(plan, field, val)

    if plan.period_end < plan.period_start:
        raise HttpError(400, "period_end must be on or after period_start.")

    plan.save()
    plan = PlanGoal.objects.select_related("parent").prefetch_related("tasks").get(
        id=plan.id
    )
    return _serialize_plan(plan)


@admin_tasks_router.delete(
    "/plans/{plan_id}",
    response={204: None},
    operation_id="adminDeletePlan",
)
def admin_delete_plan(request, plan_id: UUID):
    plan = get_object_or_404(PlanGoal, id=plan_id)
    plan.delete()
    return 204, None
