import "dotenv/config";
import path from "node:path";
import { pathToFileURL } from "node:url";
import {
  AssignmentStatus,
  EventCategory,
  EventStatus,
  PrismaClient,
  Role,
  TaskMode,
  TaskStatus,
} from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import bcrypt from "bcryptjs";
import { seedLocations } from "./seed-locations";

type DemoTaskSeed = {
  title: string;
  description: string;
  requiredVolunteers: number;
  mode: TaskMode;
};

type DemoEventSeed = {
  slug: string;
  cityName: string;
  districtName: string;
  category: EventCategory;
  daysAhead: number;
  startHour: number;
  endHour: number;
  title: string;
  description: string;
  location: string;
  tasks: DemoTaskSeed[];
};

function daysFromNow(days: number, hour: number) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(hour, 0, 0, 0);
  return d;
}

const DEMO_EVENTS: DemoEventSeed[] = [
  {
    slug: "amman-charity-marathon-2026",
    cityName: "Amman",
    districtName: "Al Abdali",
    category: EventCategory.MARATHON,
    daysAhead: 4,
    startHour: 7,
    endHour: 13,
    title: "ماراثون عمّان الخيري — فريق التنظيم والمتطوعين",
    description:
      "فعالية جري مجتمعية في قلب عمّان لدعم المبادرات الخيرية المحلية. نحتاج متطوعين لتنظيم المسار واستقبال المشاركين وتوزيع المياه والميداليات.",
    location: "البوليفارد — العبدلي، البوابة الرئيسية",
    tasks: [
      {
        title: "مكتب استقبال وتسجيل المتسابقين",
        description: "تسليم أرقام السباق وحزم الانطلاق للمشاركين.",
        requiredVolunteers: 6,
        mode: TaskMode.INSTANT_CLAIM,
      },
      {
        title: "تنظيم نقاط المسار والمشروبات",
        description: "توجيه المتسابقين وتوزيع المياه على طول خط الجري.",
        requiredVolunteers: 12,
        mode: TaskMode.INSTANT_CLAIM,
      },
      {
        title: "فريق تسليم الميداليات عند خط النهاية",
        description: "تنظيم وصول المتسابقين وتسليم الميداليات التذكارية.",
        requiredVolunteers: 5,
        mode: TaskMode.APPROVAL,
      },
    ],
  },
  {
    slug: "zarqa-youth-sports-2026",
    cityName: "Zarqa",
    districtName: "Downtown",
    category: EventCategory.SPORTS,
    daysAhead: 6,
    startHour: 9,
    endHour: 15,
    title: "بطولة الزرقاء الرياضية للشباب — التنظيم الميداني",
    description:
      "يوم رياضي مجتمعي يجمع فرق الأحياء في الزرقاء ضمن منافسات كرة القدم وكرة الطاولة مع أنشطة ترفيهية للعائلات.",
    location: "المجمع الرياضي — وسط البلد، الزرقاء",
    tasks: [
      {
        title: "تجهيز الملاعب وتسجيل الفرق",
        description: "التحقق من كشوفات اللاعبين وتجهيز خطوط الملعب.",
        requiredVolunteers: 6,
        mode: TaskMode.INSTANT_CLAIM,
      },
      {
        title: "لجنة التنظيم والتحكيم المساند",
        description: "ضبط الجداول الزمنية للمباريات وتنسيق دخول الجمهور.",
        requiredVolunteers: 4,
        mode: TaskMode.APPROVAL,
      },
    ],
  },
  {
    slug: "irbid-community-solidarity-2026",
    cityName: "Irbid",
    districtName: "Downtown",
    category: EventCategory.COMMUNITY,
    daysAhead: 8,
    startHour: 10,
    endHour: 15,
    title: "حملة التكافل وتوزيع الطرود المجتمعية — إربد",
    description:
      "مبادرة مجتمعية في محافظة إربد لتجهيز وتوزيع الطرود الغذائية والمستلزمات الأساسية على الأسر العفيفة.",
    location: "المركز المجتمعي — وسط البلد، إربد",
    tasks: [
      {
        title: "تعبئة وفرز الطرود الغذائية",
        description: "ترتيب المواد الأساسية في الصناديق المخصصة والتأكد من جاهزيتها.",
        requiredVolunteers: 10,
        mode: TaskMode.INSTANT_CLAIM,
      },
      {
        title: "فريق التوصيل والتوثيق الميداني",
        description: "مرافقة فرق التوزيع وتحديث قوائم التسليم.",
        requiredVolunteers: 5,
        mode: TaskMode.APPROVAL,
      },
    ],
  },
  {
    slug: "aqaba-south-beach-cleanup-2026",
    cityName: "Aqaba",
    districtName: "South Beach",
    category: EventCategory.CLEANUP,
    daysAhead: 10,
    startHour: 8,
    endHour: 12,
    title: "حملة تنظيف شاطئ العقبة الجنوبي والبحر الأحمر",
    description:
      "حملة بيئية لحماية البيئة البحرية في العقبة عبر تنظيف الشاطئ الجنوبي وفرز النفايات القابلة لإعادة التدوير.",
    location: "الشاطئ الجنوبي — مقابل مراكز الغوص، العقبة",
    tasks: [
      {
        title: "نقطة توزيع القفازات والأكياس",
        description: "تسجيل حضور المتطوعين وتوزيع أدوات السلامة والنظافة.",
        requiredVolunteers: 4,
        mode: TaskMode.INSTANT_CLAIM,
      },
      {
        title: "فرق جمع وفرز المخلفات الشاطئية",
        description: "العمل ضمن مجموعات لجمع النفايات وفرز البلاستيك والزجاج.",
        requiredVolunteers: 14,
        mode: TaskMode.INSTANT_CLAIM,
      },
      {
        title: "محطة الإسعاف الأولي والمياه",
        description: "توفير المياه والعناية الأولية للمتطوعين خلال الحملة.",
        requiredVolunteers: 3,
        mode: TaskMode.APPROVAL,
      },
    ],
  },
  {
    slug: "jerash-heritage-festival-2026",
    cityName: "Jerash",
    districtName: "Downtown",
    category: EventCategory.OTHER,
    daysAhead: 12,
    startHour: 9,
    endHour: 15,
    title: "تنظيم واستقبال زوار فعالية التراث في جرش",
    description:
      "دعم لوجستي وتنظيمي لفعالية ثقافية وتراثية في مدينة جرش لخدمة الزوار والأسر المنتجة المشاركة.",
    location: "الساحة التراثية — وسط جرش",
    tasks: [
      {
        title: "استقبال وإرشاد الزوار",
        description: "توجيه الزوار إلى الأجنحة التراثية وتوزيع الكتيبات التعريفية.",
        requiredVolunteers: 8,
        mode: TaskMode.INSTANT_CLAIM,
      },
      {
        title: "تنسيق أجنحة الحرفيين",
        description: "مساعدة العارضين في التجهيز وتنظيم حركة الممرات.",
        requiredVolunteers: 4,
        mode: TaskMode.APPROVAL,
      },
    ],
  },
  {
    slug: "salt-community-revival-2026",
    cityName: "Salt",
    districtName: "Downtown",
    category: EventCategory.COMMUNITY,
    daysAhead: 14,
    startHour: 9,
    endHour: 14,
    title: "مبادرة صيانة وتجميل الساحات العامة في السلط",
    description:
      "عمل تطوعي جماعي في مدينة السلط لدهان المقاعد العامة وتحسين الممرات والحدائق المجتمعية.",
    location: "ساحة العين — وسط السلط",
    tasks: [
      {
        title: "أعمال الدهان وتجميل الجدران",
        description: "تجديد طلاء الأرصفة والمقاعد الخشبية في الساحة.",
        requiredVolunteers: 8,
        mode: TaskMode.INSTANT_CLAIM,
      },
      {
        title: "تنسيق المعدات واللوجستيات",
        description: "توزيع أدوات الطلاء والمعدات ومتابعة معايير السلامة.",
        requiredVolunteers: 3,
        mode: TaskMode.APPROVAL,
      },
    ],
  },
  {
    slug: "madaba-nebo-cleanup-2026",
    cityName: "Madaba",
    districtName: "Mount Nebo",
    category: EventCategory.CLEANUP,
    daysAhead: 16,
    startHour: 8,
    endHour: 13,
    title: "حملة نظافة وتشجير محيط جبل نيبو — مادبا",
    description:
      "مبادرة بيئية لزراعة الأشجار الحرجية وتنظيف المسارات الطبيعية في محيط جبل نيبو بمحافظة مادبا.",
    location: "المدخل السياحي — جبل نيبو، مادبا",
    tasks: [
      {
        title: "فريق زراعة الأشتال والري",
        description: "حفر المواقع المخصصة وزراعة الأشتال وسقايتها.",
        requiredVolunteers: 10,
        mode: TaskMode.INSTANT_CLAIM,
      },
      {
        title: "فريق الإشراف البيئي وفرز النفايات",
        description: "ضمان جمع المخلفات من المسارات وتوثيق أعداد الأشتال.",
        requiredVolunteers: 4,
        mode: TaskMode.APPROVAL,
      },
    ],
  },
  {
    slug: "karak-mujib-sports-day-2026",
    cityName: "Karak",
    districtName: "Al Mujib",
    category: EventCategory.SPORTS,
    daysAhead: 18,
    startHour: 8,
    endHour: 14,
    title: "يوم رياضي ومسير شبابي في الكرك — وادي الموجب",
    description:
      "نشاط رياضي ومسير جماعي للشباب في محافظة الكرك لتعزيز اللياقة البدنية وروح الفريق في الهواء الطلق.",
    location: "نقطة انطلاق المسار — الموجب، الكرك",
    tasks: [
      {
        title: "تنظيم نقاط الانطلاق والاستراحة",
        description: "تسجيل المشاركين وتوزيع عبوات المياه والوجبات الخفيفة.",
        requiredVolunteers: 6,
        mode: TaskMode.INSTANT_CLAIM,
      },
      {
        title: "فريق الإرشاد والسلامة على المسار",
        description: "مرافقة المجموعات ومراقبة السلامة العامة على طول المسار.",
        requiredVolunteers: 4,
        mode: TaskMode.APPROVAL,
      },
    ],
  },
  {
    slug: "tafilah-education-drive-2026",
    cityName: "Tafilah",
    districtName: "Downtown",
    category: EventCategory.COMMUNITY,
    daysAhead: 20,
    startHour: 10,
    endHour: 15,
    title: "قافلة الدعم التعليمي وتوزيع الحقائب المدرسية — الطفيلة",
    description:
      "فعالية مجتمعية لدعم طلبة المدارس في محافظة الطفيلة من خلال تجهيز الحقائب والقرطاسية وتنظيم أنشطة تعليمية.",
    location: "قاعة النشاطات المجتمعية — وسط الطفيلة",
    tasks: [
      {
        title: "تجهيز وترتيب الحقائب المدرسية",
        description: "توزيع الدفاتر والقرطاسية داخل الحقائب حسب المرحلة الدراسية.",
        requiredVolunteers: 8,
        mode: TaskMode.INSTANT_CLAIM,
      },
      {
        title: "تنظيم ورش القراءة والأنشطة للأطفال",
        description: "تقديم أنشطة تفاعلية مبسطة للطلبة المشاركين.",
        requiredVolunteers: 4,
        mode: TaskMode.APPROVAL,
      },
    ],
  },
  {
    slug: "maan-petra-heritage-guide-2026",
    cityName: "Ma'an",
    districtName: "Petra",
    category: EventCategory.OTHER,
    daysAhead: 22,
    startHour: 9,
    endHour: 15,
    title: "مبادرة الإرشاد السياحي والتطوع التراثي في البتراء — معان",
    description:
      "مبادرة تطوعية لمساعدة الزوار وتنظيم الممرات والمحافظة على نظافة وجمال الموقع التراثي في البتراء.",
    location: "ساحة مركز الزوار — البتراء، معان",
    tasks: [
      {
        title: "فريق الترحيب وإرشاد الزوار",
        description: "تقديم المعلومات الأساسية للزوار وتسهيل حركة الدخول.",
        requiredVolunteers: 6,
        mode: TaskMode.INSTANT_CLAIM,
      },
      {
        title: "فريق التوعية بالحفاظ على الموقع الأثري",
        description: "توزيع مطويات التوعية البيئية والتنسيق مع مشرفي الموقع.",
        requiredVolunteers: 4,
        mode: TaskMode.APPROVAL,
      },
    ],
  },
  {
    slug: "balqa-deadsea-marathon-2026",
    cityName: "Balqa",
    districtName: "Sweimeh",
    category: EventCategory.MARATHON,
    daysAhead: 25,
    startHour: 7,
    endHour: 12,
    title: "سباق البحر الميت الخيري للجري — البلقاء",
    description:
      "سباق خيري على ضفاف البحر الميت في السويمة يهدف لتعزيز التطوع الرياضي ودعم المبادرات الصحية.",
    location: "الواجهة الشاطئية — السويمة، البلقاء",
    tasks: [
      {
        title: "تسجيل المتطوعين وتوزيع الشارات",
        description: "استقبال المشاركين في منطقة الانطلاق وإتمام التسجيل.",
        requiredVolunteers: 5,
        mode: TaskMode.INSTANT_CLAIM,
      },
      {
        title: "محطات المياه والتبريد",
        description: "تجهيز وتوزيع المياه الباردة عند كل كيلومتر.",
        requiredVolunteers: 10,
        mode: TaskMode.INSTANT_CLAIM,
      },
      {
        title: "لجنة خط النهاية والتكريم",
        description: "توثيق الوصول وتسليم الشهادات والميداليات.",
        requiredVolunteers: 4,
        mode: TaskMode.APPROVAL,
      },
    ],
  },
  {
    slug: "mafraq-youth-sports-league-2026",
    cityName: "Mafraq",
    districtName: "Al Bayt",
    category: EventCategory.SPORTS,
    daysAhead: 28,
    startHour: 16,
    endHour: 20,
    title: "الدوري التطوعي لكرة القدم والأنشطة الشبابية — المفرق",
    description:
      "بطولة شبابية مفتوحة في محافظة المفرق لتعزيز الروح الرياضية والمشاركة المجتمعية بين فرق الشباب.",
    location: "الملاعب المجتمعية — حي البيت، المفرق",
    tasks: [
      {
        title: "تنظيم جدول المباريات والاستقبال",
        description: "إدارة تسجيل الفرق وتوزيع القمصان والمياه.",
        requiredVolunteers: 6,
        mode: TaskMode.INSTANT_CLAIM,
      },
      {
        title: "إدارة السلامة والإشراف الميداني",
        description: "متابعة التجهيزات الطبية الخفيفة وسلامة الجمهور.",
        requiredVolunteers: 3,
        mode: TaskMode.APPROVAL,
      },
    ],
  },
];

export async function seedAccountsAndGovernorateEvents(db: PrismaClient) {
  await seedLocations(db);

  const cities = await db.city.findMany({
    include: { districts: true },
  });
  const cityByName = new Map(cities.map((c) => [c.name, c]));

  const amman = cityByName.get("Amman");

  const orgPasswordHash = await bcrypt.hash("Org@1234", 10);
  const organizer = await db.user.upsert({
    where: { email: "organizer@fazaa.jo" },
    update: {
      name: "مبادرة فزعة",
      passwordHash: orgPasswordHash,
      role: Role.ORGANIZER,
    },
    create: {
      name: "مبادرة فزعة",
      email: "organizer@fazaa.jo",
      passwordHash: orgPasswordHash,
      phone: "+962790000000",
      role: Role.ORGANIZER,
      organizerProfile: {
        create: {
          orgName: "مبادرة فزعة الأردن",
          bio: "منظمة مجتمعية لتنسيق الفعاليات التطوعية في جميع محافظات المملكة.",
          isVerified: true,
        },
      },
    },
    include: { organizerProfile: true },
  });

  if (!organizer.organizerProfile) {
    await db.organizerProfile.create({
      data: {
        userId: organizer.id,
        orgName: "مبادرة فزعة الأردن",
        bio: "منظمة مجتمعية لتنسيق الفعاليات التطوعية في جميع محافظات المملكة.",
        isVerified: true,
      },
    });
  } else if (!organizer.organizerProfile.isVerified) {
    await db.organizerProfile.update({
      where: { id: organizer.organizerProfile.id },
      data: { isVerified: true },
    });
  }

  const oldOrganizer = await db.user.findUnique({
    where: { email: "organizer@fazaa.sa" },
    select: { id: true },
  });
  if (oldOrganizer) {
    await db.event.updateMany({
      where: { organizerId: oldOrganizer.id },
      data: { organizerId: organizer.id },
    });
    await db.verificationDocument.updateMany({
      where: { organizerId: oldOrganizer.id },
      data: { organizerId: organizer.id },
    });
    await db.user.delete({ where: { id: oldOrganizer.id } });
  }

  const volunteerPasswordHash = await bcrypt.hash("User@1234", 10);
  const volunteerUser = await db.user.upsert({
    where: { email: "user@fazaa.jo" },
    update: {
      name: "أحمد المتطوع",
      passwordHash: volunteerPasswordHash,
      role: Role.VOLUNTEER,
      preferredCityId: amman?.id ?? null,
    },
    create: {
      name: "أحمد المتطوع",
      email: "user@fazaa.jo",
      passwordHash: volunteerPasswordHash,
      phone: "+962790000001",
      role: Role.VOLUNTEER,
      preferredCityId: amman?.id ?? null,
    },
  });

  const adminPasswordHash = await bcrypt.hash("Admin@1234", 10);
  const adminUser = await db.user.upsert({
    where: { email: "admin@fazaa.jo" },
    update: {
      name: "مشرف فزعة",
      passwordHash: adminPasswordHash,
      role: Role.ADMIN,
    },
    create: {
      name: "مشرف فزعة",
      email: "admin@fazaa.jo",
      passwordHash: adminPasswordHash,
      phone: "+962790000002",
      role: Role.ADMIN,
    },
  });

  const seededTasksBySlug = new Map<string, string[]>();

  for (const item of DEMO_EVENTS) {
    const city = cityByName.get(item.cityName);
    if (!city) {
      throw new Error(`Missing city "${item.cityName}" in database.`);
    }
    const district =
      city.districts.find((d) => d.name === item.districtName) ?? city.districts[0];

    const startsAt = daysFromNow(item.daysAhead, item.startHour);
    const endsAt = daysFromNow(item.daysAhead, item.endHour);

    const existing = await db.event.findUnique({
      where: { slug: item.slug },
      include: { tasks: { orderBy: { createdAt: "asc" }, select: { id: true } } },
    });

    if (existing) {
      await db.event.update({
        where: { id: existing.id },
        data: {
          title: item.title,
          description: item.description,
          category: item.category,
          status: EventStatus.PUBLISHED,
          city: city.name,
          cityId: city.id,
          districtId: district?.id ?? null,
          location: item.location,
          startsAt,
          endsAt,
        },
      });
      if (existing.tasks.length === 0) {
        const createdTasks = await Promise.all(
          item.tasks.map((t) =>
            db.task.create({
              data: {
                eventId: existing.id,
                title: t.title,
                description: t.description,
                requiredVolunteers: t.requiredVolunteers,
                mode: t.mode,
                status: TaskStatus.OPEN,
              },
              select: { id: true },
            }),
          ),
        );
        seededTasksBySlug.set(
          item.slug,
          createdTasks.map((t) => t.id),
        );
      } else {
        seededTasksBySlug.set(
          item.slug,
          existing.tasks.map((t) => t.id),
        );
      }
    } else {
      const created = await db.event.create({
        data: {
          organizerId: organizer.id,
          title: item.title,
          slug: item.slug,
          description: item.description,
          category: item.category,
          status: EventStatus.PUBLISHED,
          city: city.name,
          cityId: city.id,
          districtId: district?.id ?? null,
          location: item.location,
          startsAt,
          endsAt,
          tasks: {
            create: item.tasks.map((t) => ({
              title: t.title,
              description: t.description,
              requiredVolunteers: t.requiredVolunteers,
              mode: t.mode,
              status: TaskStatus.OPEN,
            })),
          },
        },
        include: { tasks: { orderBy: { createdAt: "asc" }, select: { id: true } } },
      });
      seededTasksBySlug.set(
        item.slug,
        created.tasks.map((t) => t.id),
      );
    }
  }

  const ammanTasks = seededTasksBySlug.get("amman-charity-marathon-2026") ?? [];
  const zarqaTasks = seededTasksBySlug.get("zarqa-youth-sports-2026") ?? [];

  if (ammanTasks[0]) {
    await db.taskAssignment.upsert({
      where: {
        taskId_volunteerId: { taskId: ammanTasks[0], volunteerId: volunteerUser.id },
      },
      update: { status: AssignmentStatus.CONFIRMED },
      create: {
        taskId: ammanTasks[0],
        volunteerId: volunteerUser.id,
        status: AssignmentStatus.CONFIRMED,
      },
    });
  }

  if (zarqaTasks[1]) {
    await db.taskAssignment.upsert({
      where: {
        taskId_volunteerId: { taskId: zarqaTasks[1], volunteerId: volunteerUser.id },
      },
      update: { status: AssignmentStatus.PENDING },
      create: {
        taskId: zarqaTasks[1],
        volunteerId: volunteerUser.id,
        status: AssignmentStatus.PENDING,
        note: "جاهز للمساعدة في التنظيم والتحكيم الميداني.",
      },
    });
  }

  console.log("Demo accounts & governorate events ready:");
  console.log(`  Volunteer: ${volunteerUser.email} / User@1234 (${volunteerUser.role})`);
  console.log(`  Organizer: ${organizer.email} / Org@1234 (${organizer.role})`);
  console.log(`  Admin:     ${adminUser.email} / Admin@1234 (${adminUser.role})`);
  console.log(`  Events seeded/updated: ${DEMO_EVENTS.length} across 12 governorates`);
}

const isDirectRun =
  !!process.argv[1] &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isDirectRun) {
  const adapter = new PrismaPg({ connectionString: process.env.DIRECT_DATABASE_URL ?? process.env.DATABASE_URL! });
  const db = new PrismaClient({ adapter });
  seedAccountsAndGovernorateEvents(db)
    .catch((e) => {
      console.error(e);
      process.exit(1);
    })
    .finally(() => db.$disconnect());
}
