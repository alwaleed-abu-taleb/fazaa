import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock,
  MapPin,
  Plus,
  ShieldCheck,
  Users,
} from "lucide-react";
import { AssignmentStatus, EventStatus, TaskMode, TaskStatus } from "@/generated/prisma/client";
import { getCurrentUser } from "@/server/auth";
import {
  getAdminTasksPageData,
  getOrganizerTasksPageData,
  getVolunteerTasksPageData,
} from "@/features/tasks/queries";
import { SignupButton, type MySignupState } from "@/features/tasks/components/SignupButton";
import { ApprovalButtons } from "@/features/dashboard/components/ApprovalButtons";
import { StatCard } from "@/features/dashboard/components/StatCard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { formatDate } from "@/lib/format";

export const metadata: Metadata = { title: "المهام" };

const taskStatusMeta: Record<
  TaskStatus,
  { label: string; variant: "volunteer" | "secondary" | "completed" }
> = {
  OPEN: { label: "مفتوحة", variant: "volunteer" },
  CLOSED: { label: "مغلقة", variant: "secondary" },
  COMPLETED: { label: "مكتملة", variant: "completed" },
};

const taskModeLabelsAr: Record<TaskMode, string> = {
  INSTANT_CLAIM: "تسجيل فوري",
  APPROVAL: "يتطلب موافقة",
};

const eventStatusLabelsAr: Record<EventStatus, string> = {
  DRAFT: "مسودة",
  PUBLISHED: "منشور",
  ONGOING: "جاري",
  COMPLETED: "مكتمل",
  CANCELLED: "ملغي",
};

const assignmentBadgeMeta: Record<
  AssignmentStatus,
  { label: string; variant: "organizer" | "pending" | "completed" | "secondary" }
> = {
  CONFIRMED: { label: "مؤكد", variant: "organizer" },
  PENDING: { label: "قيد المراجعة", variant: "pending" },
  COMPLETED: { label: "مكتمل", variant: "completed" },
  CANCELLED: { label: "ملغي", variant: "secondary" },
  NO_SHOW: { label: "لم يحضر", variant: "secondary" },
};

function parseTaskStatusFilter(raw: string | string[] | undefined): TaskStatus | undefined {
  if (typeof raw !== "string") return undefined;
  if (raw === TaskStatus.OPEN || raw === TaskStatus.CLOSED || raw === TaskStatus.COMPLETED) {
    return raw;
  }
  return undefined;
}

function StatusFilterBar({ active }: { active?: TaskStatus }) {
  const options: { label: string; value?: TaskStatus }[] = [
    { label: "الكل" },
    { label: "مفتوحة", value: TaskStatus.OPEN },
    { label: "مغلقة", value: TaskStatus.CLOSED },
    { label: "مكتملة", value: TaskStatus.COMPLETED },
  ];

  return (
    <div className="flex flex-wrap items-center gap-2" role="navigation" aria-label="تصفية المهام">
      {options.map((opt) => {
        const isCurrent = active === opt.value;
        const href = opt.value ? `/tasks?status=${opt.value}` : "/tasks";
        return (
          <Button
            key={opt.label}
            asChild
            size="sm"
            variant={isCurrent ? "default" : "outline"}
          >
            <Link href={href} aria-current={isCurrent ? "page" : undefined}>
              {opt.label}
            </Link>
          </Button>
        );
      })}
    </div>
  );
}

export default async function TasksPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const sp = await searchParams;
  const statusFilter = parseTaskStatusFilter(sp.status);

  if (user.role === "ADMIN") {
    return <AdminTasksView statusFilter={statusFilter} />;
  }

  if (user.role === "ORGANIZER") {
    return <OrganizerTasksView organizerId={user.id} statusFilter={statusFilter} />;
  }

  return <VolunteerTasksView volunteerId={user.id} />;
}

async function VolunteerTasksView({ volunteerId }: { volunteerId: string }) {
  const { myAssignments, openTasks } = await getVolunteerTasksPageData(volunteerId);

  const confirmedCount = myAssignments.filter(
    (a) => a.status === AssignmentStatus.CONFIRMED,
  ).length;
  const pendingCount = myAssignments.filter(
    (a) => a.status === AssignmentStatus.PENDING,
  ).length;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-h2 font-bold tracking-tight md:text-h1">المهام التطوعية</h1>
          <p className="mt-1 text-body text-muted-foreground">
            تابع مهامك المسجّلة أو اختر مهمة جديدة متاحة في المحافظات.
          </p>
        </div>
        <Button asChild size="sm" variant="outline">
          <Link href="/events">تصفح الأحداث</Link>
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard icon={CheckCircle2} label="مهامي المؤكدة" value={String(confirmedCount)} />
        <StatCard
          icon={Clock}
          label="طلبات قيد المراجعة"
          value={String(pendingCount)}
          highlight={pendingCount > 0}
        />
        <StatCard icon={ClipboardList} label="مهام متاحة الآن" value={String(openTasks.length)} />
      </div>

      {/* My assignments */}
      <section>
        <h2 className="mb-4 text-h2 font-semibold tracking-tight">مهامي</h2>
        {myAssignments.length > 0 ? (
          <ul className="space-y-3">
            {myAssignments.map((a) => {
              const badge = assignmentBadgeMeta[a.status];
              const isActive =
                a.status === AssignmentStatus.CONFIRMED ||
                a.status === AssignmentStatus.PENDING;
              const signupState: MySignupState =
                a.status === AssignmentStatus.CONFIRMED ? "CONFIRMED" : "PENDING";
              const cityLabel =
                a.task.event.cityObj?.arabic ?? a.task.event.city ?? "غير محدد";

              return (
                <li
                  key={a.id}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-card border border-border bg-card p-4"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-body font-semibold">{a.task.title}</h3>
                      <Badge variant={badge.variant}>{badge.label}</Badge>
                      <Badge variant="secondary">{taskModeLabelsAr[a.task.mode]}</Badge>
                    </div>
                    <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-caption text-muted-foreground">
                      <Link
                        href={`/events/${a.task.event.id}`}
                        className="font-medium text-dead-sea underline-offset-2 hover:underline"
                      >
                        {a.task.event.title}
                      </Link>
                      <span className="flex items-center gap-1">
                        <MapPin className="size-3.5" aria-hidden="true" />
                        {cityLabel}
                      </span>
                      <span className="flex items-center gap-1">
                        <CalendarDays className="size-3.5" aria-hidden="true" />
                        {formatDate(a.task.event.startsAt)}
                      </span>
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {isActive && (
                      <SignupButton
                        taskId={a.task.id}
                        assignmentId={a.id}
                        mode={a.task.mode}
                        state={signupState}
                        full={false}
                      />
                    )}
                    <Button asChild size="sm" variant="outline">
                      <Link href={`/events/${a.task.event.id}`}>عرض الحدث</Link>
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="rounded-card border border-dashed border-border p-10 text-center">
            <p className="text-body text-muted-foreground">
              لم تسجل في أي مهمة بعد — اختر من المهام المتاحة أدناه.
            </p>
          </div>
        )}
      </section>

      {/* Open tasks across events */}
      <section>
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-h2 font-semibold tracking-tight">المهام المتاحة للتطوع</h2>
            <p className="mt-1 text-body text-muted-foreground">
              مهام مفتوحة من جميع الفعاليات المنشورة حالياً.
            </p>
          </div>
        </div>

        {openTasks.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {openTasks.map((task) => {
              const confirmed = task._count.assignments;
              const pct =
                task.requiredVolunteers > 0
                  ? Math.min(100, Math.round((confirmed / task.requiredVolunteers) * 100))
                  : 0;
              const myAssignment = task.assignments[0] ?? null;
              const state: MySignupState =
                myAssignment?.status === AssignmentStatus.CONFIRMED
                  ? "CONFIRMED"
                  : myAssignment?.status === AssignmentStatus.PENDING
                    ? "PENDING"
                    : "NONE";
              const wasHandledBefore =
                myAssignment !== null && state === "NONE";
              const full = confirmed >= task.requiredVolunteers && state === "NONE";
              const cityLabel = [task.event.cityObj?.arabic ?? task.event.city, task.event.district?.arabic]
                .filter(Boolean)
                .join(" — ");

              return (
                <Card key={task.id}>
                  <CardContent className="flex h-full flex-col justify-between gap-4 pt-2">
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="text-h3 font-semibold leading-snug">{task.title}</h3>
                          {task.description && (
                            <p className="mt-1 text-body text-muted-foreground">
                              {task.description}
                            </p>
                          )}
                        </div>
                        <Badge variant="secondary">{taskModeLabelsAr[task.mode]}</Badge>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-caption text-muted-foreground">
                        <Link
                          href={`/events/${task.event.id}`}
                          className="font-medium text-dead-sea underline-offset-2 hover:underline"
                        >
                          {task.event.title}
                        </Link>
                        {cityLabel && (
                          <span className="flex items-center gap-1">
                            <MapPin className="size-3.5" aria-hidden="true" />
                            {cityLabel}
                          </span>
                        )}
                        <span className="flex items-center gap-1">
                          <CalendarDays className="size-3.5" aria-hidden="true" />
                          {formatDate(task.event.startsAt)}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-3">
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-caption text-muted-foreground">
                          <span className="flex items-center gap-1.5">
                            <Users className="size-3.5" aria-hidden="true" />
                            {confirmed} من {task.requiredVolunteers} متطوع
                          </span>
                          <span>{pct}%</span>
                        </div>
                        <Progress value={pct} className="h-2" />
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        {wasHandledBefore ? (
                          <Badge variant="secondary">
                            {assignmentBadgeMeta[myAssignment.status].label}
                          </Badge>
                        ) : (
                          <SignupButton
                            taskId={task.id}
                            assignmentId={myAssignment?.id ?? null}
                            mode={task.mode}
                            state={state}
                            full={full}
                          />
                        )}
                        <Button asChild size="sm" variant="outline">
                          <Link href={`/events/${task.event.id}`}>تفاصيل الحدث</Link>
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        ) : (
          <div className="rounded-card border border-dashed border-border p-10 text-center">
            <p className="text-body text-muted-foreground">لا توجد مهام مفتوحة حالياً.</p>
          </div>
        )}
      </section>
    </div>
  );
}

async function OrganizerTasksView({
  organizerId,
  statusFilter,
}: {
  organizerId: string;
  statusFilter?: TaskStatus;
}) {
  const { tasks, stats } = await getOrganizerTasksPageData(organizerId, statusFilter);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-h2 font-bold tracking-tight md:text-h1">إدارة المهام</h1>
          <p className="mt-1 text-body text-muted-foreground">
            تابع جميع المهام في أحداثك وراجع طلبات المتطوعين.
          </p>
        </div>
        <Button asChild size="sm">
          <Link href="/events/new">
            <Plus className="size-4" aria-hidden="true" /> إنشاء حدث جديد
          </Link>
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard icon={ClipboardList} label="إجمالي المهام" value={String(stats.total)} />
        <StatCard icon={CheckCircle2} label="مهام مفتوحة" value={String(stats.open)} />
        <StatCard icon={Users} label="متطوعون مؤكدون" value={String(stats.confirmedSlots)} />
        <StatCard
          icon={Clock}
          label="طلبات قيد المراجعة"
          value={String(stats.pendingApps)}
          highlight={stats.pendingApps > 0}
        />
      </div>

      <StatusFilterBar active={statusFilter} />

      {tasks.length > 0 ? (
        <div className="space-y-4">
          {tasks.map((task) => {
            const confirmed = task._count.assignments;
            const pct =
              task.requiredVolunteers > 0
                ? Math.min(100, Math.round((confirmed / task.requiredVolunteers) * 100))
                : 0;
            const pendingAssignments = task.assignments.filter(
              (a) => a.status === AssignmentStatus.PENDING,
            );
            const tStatus = taskStatusMeta[task.status];
            const cityLabel = task.event.cityObj?.arabic ?? task.event.city;

            return (
              <Card key={task.id}>
                <CardContent className="space-y-4 pt-2">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-h3 font-semibold">{task.title}</h2>
                        <Badge variant={tStatus.variant}>{tStatus.label}</Badge>
                        <Badge variant="secondary">{taskModeLabelsAr[task.mode]}</Badge>
                      </div>
                      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-caption text-muted-foreground">
                        <Link
                          href={`/dashboard/events/${task.event.id}`}
                          className="font-medium text-dead-sea underline-offset-2 hover:underline"
                        >
                          {task.event.title}
                        </Link>
                        <span>({eventStatusLabelsAr[task.event.status]})</span>
                        {cityLabel && <span>· {cityLabel}</span>}
                        <span>· {formatDate(task.event.startsAt)}</span>
                      </p>
                    </div>
                    <Button asChild size="sm" variant="outline">
                      <Link href={`/dashboard/events/${task.event.id}`}>إدارة الحدث</Link>
                    </Button>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-caption text-muted-foreground">
                      <span className="flex items-center gap-1.5">
                        <Users className="size-3.5" aria-hidden="true" />
                        {confirmed} / {task.requiredVolunteers} متطوع مؤكد
                      </span>
                      <span>{pct}%</span>
                    </div>
                    <Progress value={pct} className="h-2" />
                  </div>

                  {pendingAssignments.length > 0 && (
                    <div className="rounded-input border border-gold/40 bg-sand/10 p-3">
                      <p className="mb-2 text-caption font-semibold">
                        طلبات بانتظار الموافقة ({pendingAssignments.length})
                      </p>
                      <ul className="space-y-2">
                        {pendingAssignments.map((a) => (
                          <li
                            key={a.id}
                            className="flex flex-wrap items-center justify-between gap-2 text-body"
                          >
                            <div className="min-w-0">
                              <span className="font-medium">{a.volunteer.name}</span>
                              <span className="ms-2 text-caption text-muted-foreground">
                                {a.volunteer.email}
                              </span>
                            </div>
                            <ApprovalButtons assignmentId={a.id} />
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        <div className="rounded-card border border-dashed border-border p-12 text-center">
          <p className="text-body text-muted-foreground">
            {statusFilter ? "لا توجد مهام بهذه الحالة." : "لم تنشئ أي مهام بعد."}
          </p>
        </div>
      )}
    </div>
  );
}

async function AdminTasksView({ statusFilter }: { statusFilter?: TaskStatus }) {
  const { tasks, stats } = await getAdminTasksPageData(statusFilter);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-h2 font-bold tracking-tight md:text-h1">إدارة مهام المنصة</h1>
          <p className="mt-1 text-body text-muted-foreground">
            نظرة شاملة للمشرف على جميع المهام والفعاليات عبر المحافظات.
          </p>
        </div>
        <Button asChild size="sm" variant="outline">
          <Link href="/dashboard/verification">
            <ShieldCheck className="size-4" aria-hidden="true" /> مراجعة طلبات التوثيق
          </Link>
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard icon={ClipboardList} label="إجمالي المهام" value={String(stats.total)} />
        <StatCard icon={CheckCircle2} label="مهام مفتوحة" value={String(stats.open)} />
        <StatCard icon={Users} label="متطوعون مؤكدون" value={String(stats.confirmedSlots)} />
        <StatCard
          icon={Clock}
          label="طلبات معلقة"
          value={String(stats.pendingApps)}
          highlight={stats.pendingApps > 0}
        />
      </div>

      <StatusFilterBar active={statusFilter} />

      {tasks.length > 0 ? (
        <div className="space-y-3">
          {tasks.map((task) => {
            const confirmed = task._count.assignments;
            const pendingCount = task.assignments.filter(
              (a) => a.status === AssignmentStatus.PENDING,
            ).length;
            const pct =
              task.requiredVolunteers > 0
                ? Math.min(100, Math.round((confirmed / task.requiredVolunteers) * 100))
                : 0;
            const tStatus = taskStatusMeta[task.status];
            const cityLabel = task.event.cityObj?.arabic ?? task.event.city ?? "غير محدد";
            const organizerName =
              task.event.organizer.organizerProfile?.orgName ?? task.event.organizer.name;

            return (
              <Card key={task.id}>
                <CardContent className="space-y-3 pt-2">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-h3 font-semibold">{task.title}</h2>
                        <Badge variant={tStatus.variant}>{tStatus.label}</Badge>
                        <Badge variant="secondary">{taskModeLabelsAr[task.mode]}</Badge>
                        {pendingCount > 0 && (
                          <Badge variant="organizer">
                            {pendingCount} طلب بانتظار المراجعة
                          </Badge>
                        )}
                      </div>
                      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-caption text-muted-foreground">
                        <Link
                          href={`/events/${task.event.id}`}
                          className="font-medium text-dead-sea underline-offset-2 hover:underline"
                        >
                          {task.event.title}
                        </Link>
                        <span>({eventStatusLabelsAr[task.event.status]})</span>
                        <span className="flex items-center gap-1">
                          <MapPin className="size-3.5" aria-hidden="true" />
                          {cityLabel}
                        </span>
                        <span>· {organizerName}</span>
                        <span>· {formatDate(task.event.startsAt)}</span>
                      </p>
                    </div>
                    <Button asChild size="sm" variant="outline">
                      <Link href={`/events/${task.event.id}`}>عرض الحدث</Link>
                    </Button>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-caption text-muted-foreground">
                      <span className="flex items-center gap-1.5">
                        <Users className="size-3.5" aria-hidden="true" />
                        {confirmed} / {task.requiredVolunteers} متطوع مؤكد
                      </span>
                      <span>{pct}%</span>
                    </div>
                    <Progress value={pct} className="h-2" />
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        <div className="rounded-card border border-dashed border-border p-12 text-center">
          <p className="text-body text-muted-foreground">لا توجد مهام مطابقة للتصفية الحالية.</p>
        </div>
      )}
    </div>
  );
}
