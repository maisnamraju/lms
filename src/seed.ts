import type { Payload } from 'payload'

// ─── Helpers ──────────────────────────────────────────────────────────

/** Download a file from URL and return a Payload-compatible file object */
async function downloadFile(
  url: string,
  name: string,
  mimetype: string,
): Promise<{ data: Buffer; mimetype: string; name: string; size: number } | null> {
  try {
    const res = await fetch(url)
    if (!res.ok) return null
    const arrayBuffer = await res.arrayBuffer()
    const data = Buffer.from(arrayBuffer)
    return { data, mimetype, name, size: data.length }
  } catch {
    return null
  }
}

/** Create a minimal valid PDF with title and body text */
function createPDF(title: string, lines: string[]): Buffer {
  const stream = [
    'BT',
    '/F1 20 Tf',
    '50 740 Td',
    `(${title}) Tj`,
    '0 -40 Td',
    '/F1 11 Tf',
    ...lines.map((l) => `0 -18 Td (${l.replace(/[()\\]/g, '\\$&')}) Tj`),
    'ET',
  ].join('\n')

  const objs = [
    '1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj',
    '2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj',
    `3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>endobj`,
    `4 0 obj<</Length ${stream.length}>>stream\n${stream}\nendstream endobj`,
    '5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj',
  ]

  let pdf = '%PDF-1.4\n'
  const offsets: number[] = []
  for (const obj of objs) {
    offsets.push(pdf.length)
    pdf += obj + '\n'
  }
  const xref = pdf.length
  pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`
  for (const o of offsets) pdf += `${String(o).padStart(10, '0')} 00000 n \n`
  pdf += `trailer<</Size ${objs.length + 1}/Root 1 0 R>>\nstartxref\n${xref}\n%%EOF`
  return Buffer.from(pdf)
}

/** Lexical text node */
const textNode = (text: string, format: number = 0) => ({
  type: 'text',
  text,
  format,
  mode: 'normal' as const,
  style: '',
  detail: 0,
  version: 1,
})

/** Lexical paragraph */
const p = (...children: ReturnType<typeof textNode>[]) => ({
  type: 'paragraph',
  children,
  direction: 'ltr' as const,
  format: '' as const,
  indent: 0,
  version: 1,
  textFormat: 0,
  textStyle: '',
})

/** Lexical heading */
const h = (tag: 'h1' | 'h2' | 'h3', text: string) => ({
  type: 'heading',
  tag,
  children: [textNode(text)],
  direction: 'ltr' as const,
  format: '' as const,
  indent: 0,
  version: 1,
})

/** Lexical unordered list */
const ul = (items: string[]) => ({
  type: 'list',
  listType: 'bullet' as const,
  start: 1,
  children: items.map((item, i) => ({
    type: 'listitem',
    value: i + 1,
    children: [textNode(item)],
    direction: 'ltr' as const,
    format: '' as const,
    indent: 0,
    version: 1,
  })),
  direction: 'ltr' as const,
  format: '' as const,
  indent: 0,
  version: 1,
  tag: 'ul',
})

/** Wrap blocks into a Lexical root document */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const richText = (...blocks: any[]) => ({
  root: {
    type: 'root',
    children: blocks,
    direction: 'ltr' as const,
    format: '' as const,
    indent: 0,
    version: 1,
  },
})

// ─── Sample video URLs (public domain / freely available) ─────────

const SAMPLE_VIDEOS = [
  {
    url: 'https://www.w3schools.com/html/mov_bbb.mp4',
    name: 'mission-values.mp4',
    alt: 'Our Mission & Values video',
  },
  {
    url: 'https://www.w3schools.com/html/movie.mp4',
    name: 'fire-evacuation.mp4',
    alt: 'Fire Evacuation Plan video',
  },
  {
    url: 'https://www.w3schools.com/html/mov_bbb.mp4',
    name: 'oauth-jwt.mp4',
    alt: 'OAuth 2.0 and JWT tutorial',
  },
  {
    url: 'https://www.w3schools.com/html/mov_bbb.mp4',
    name: 'effective-communication.mp4',
    alt: 'Effective Communication video',
  },
]

// ─── Main seed function ───────────────────────────────────────────

export const seed = async (payload: Payload): Promise<void> => {
  payload.logger.info('Seeding database...')

  const existingUsers = await payload.find({
    collection: 'users',
    where: { email: { equals: 'admin@company.com' } },
    limit: 1,
  })

  if (existingUsers.docs.length > 0) {
    payload.logger.info('Database already seeded. Skipping.')
    return
  }

  // ─── Upload media ──────────────────────────────────────────────

  payload.logger.info('Downloading sample videos...')
  const videoMedia: Record<string, number> = {}
  for (const v of SAMPLE_VIDEOS) {
    const file = await downloadFile(v.url, v.name, 'video/mp4')
    if (file) {
      const media = await payload.create({
        collection: 'media',
        data: { alt: v.alt },
        file,
      })
      videoMedia[v.name] = media.id as number
      payload.logger.info(`  Uploaded ${v.name}`)
    } else {
      payload.logger.warn(`  Failed to download ${v.name} - skipping`)
    }
  }

  payload.logger.info('Creating sample PDF documents...')
  const pdfFiles: Record<string, number> = {}

  const pdfs = [
    {
      name: 'org-structure.pdf',
      alt: 'Organizational Structure document',
      title: 'Organizational Structure',
      lines: [
        'Company Org Chart & Reporting Lines',
        '',
        'Executive Team:',
        '  CEO - Jane Doe',
        '  CTO - John Smith',
        '  CFO - Maria Garcia',
        '',
        'Engineering reports to CTO',
        'Sales reports to CEO',
        'HR reports to CEO',
        'Operations reports to CFO',
      ],
    },
    {
      name: 'workstation-setup.pdf',
      alt: 'Workstation setup guide',
      title: 'Setting Up Your Workstation',
      lines: [
        'IT Setup Checklist for New Employees',
        '',
        '1. Collect your laptop from IT (Room 201)',
        '2. Connect to corporate WiFi: CorpNet-Secure',
        '3. Set up your email in Outlook or Gmail',
        '4. Install required software from Self-Service Portal',
        '5. Configure VPN for remote access',
        '6. Set up 2FA on your accounts',
      ],
    },
    {
      name: 'first-aid-basics.pdf',
      alt: 'First Aid basics guide',
      title: 'First Aid Basics',
      lines: [
        'Workplace First Aid Quick Reference',
        '',
        'Emergency Number: 911 (or ext. 5555 internal)',
        '',
        'CPR Steps:',
        '1. Check scene safety',
        '2. Call for help',
        '3. 30 chest compressions',
        '4. 2 rescue breaths',
        '5. Repeat until help arrives',
        '',
        'AED locations: Lobby, Floor 2 kitchen, Gym',
      ],
    },
    {
      name: 'gdpr-guide.pdf',
      alt: 'GDPR overview document',
      title: 'What is GDPR?',
      lines: [
        'General Data Protection Regulation Overview',
        '',
        'GDPR is a regulation in EU law on data protection',
        'and privacy for all individuals within the EU.',
        '',
        'Key Rights of Data Subjects:',
        '- Right to access',
        '- Right to rectification',
        '- Right to erasure (right to be forgotten)',
        '- Right to data portability',
        '- Right to object to processing',
        '',
        'Applies to ANY company processing EU resident data.',
      ],
    },
    {
      name: 'data-protection-principles.pdf',
      alt: 'Data Protection Principles',
      title: 'Key Principles of Data Protection',
      lines: [
        'The 7 Principles of GDPR',
        '',
        '1. Lawfulness, fairness, and transparency',
        '2. Purpose limitation',
        '3. Data minimisation',
        '4. Accuracy',
        '5. Storage limitation',
        '6. Integrity and confidentiality',
        '7. Accountability',
        '',
        'All employees must follow these principles.',
      ],
    },
    {
      name: 'handling-personal-data.pdf',
      alt: 'Handling Personal Data guide',
      title: 'Handling Personal Data in Daily Work',
      lines: [
        'Practical Guide to Data Handling',
        '',
        'DO:',
        '- Encrypt sensitive files before sharing',
        '- Use approved tools for data processing',
        '- Report suspicious data access immediately',
        '- Lock your screen when away from desk',
        '',
        'DO NOT:',
        '- Share login credentials',
        '- Send personal data via unencrypted email',
        '- Store personal data on USB drives',
        '- Access data you do not need for your role',
      ],
    },
    {
      name: 'data-breach-procedure.pdf',
      alt: 'Data breach reporting procedure',
      title: 'Data Breach Reporting Procedure',
      lines: [
        'Incident Response Steps',
        '',
        '1. IDENTIFY the breach',
        '2. CONTAIN - stop further data loss',
        '3. REPORT to DPO within 4 hours internally',
        '4. DPO reports to authority within 72 hours',
        '5. DOCUMENT everything',
        '6. NOTIFY affected individuals if high risk',
        '',
        'Contact: dpo@company.com or ext. 7777',
      ],
    },
    {
      name: 'rbac-guide.pdf',
      alt: 'Role-Based Access Control guide',
      title: 'Role-Based Access Control (RBAC)',
      lines: [
        'RBAC Implementation Guide',
        '',
        'Principle of Least Privilege:',
        'Grant only the minimum permissions needed.',
        '',
        'Common Roles:',
        '- Admin: Full system access',
        '- Editor: Read/write content',
        '- Viewer: Read-only access',
        '- Guest: Limited public access',
        '',
        'Always use role-based rather than user-based',
        'permissions for scalability.',
      ],
    },
    {
      name: 'sql-injection.pdf',
      alt: 'SQL Injection prevention guide',
      title: 'SQL Injection Prevention',
      lines: [
        'Preventing SQL Injection Attacks',
        '',
        'NEVER concatenate user input into SQL queries.',
        '',
        'Bad:  SELECT * FROM users WHERE id = " + userId',
        'Good: SELECT * FROM users WHERE id = $1',
        '',
        'Best Practices:',
        '1. Use parameterized queries / prepared statements',
        '2. Use an ORM (Prisma, Drizzle, TypeORM)',
        '3. Validate and sanitize all input',
        '4. Use database user with minimal privileges',
        '5. Enable WAF rules for SQL injection',
      ],
    },
    {
      name: 'rate-limiting.pdf',
      alt: 'Rate Limiting guide',
      title: 'Rate Limiting & DDoS Protection',
      lines: [
        'API Rate Limiting Strategies',
        '',
        'Common Algorithms:',
        '- Fixed Window: Simple counter per time window',
        '- Sliding Window: Smoother rate limiting',
        '- Token Bucket: Allows bursts up to limit',
        '- Leaky Bucket: Constant output rate',
        '',
        'Recommended Headers:',
        'X-RateLimit-Limit: 100',
        'X-RateLimit-Remaining: 45',
        'X-RateLimit-Reset: 1609459200',
        '',
        'Return HTTP 429 when limit exceeded.',
      ],
    },
    {
      name: 'leadership-vs-management.pdf',
      alt: 'Leadership vs Management document',
      title: 'Leadership vs Management',
      lines: [
        'Understanding the Difference',
        '',
        'Leadership:',
        '- Sets vision and direction',
        '- Inspires and motivates',
        '- Focuses on people',
        '- Drives change',
        '',
        'Management:',
        '- Plans and organizes',
        '- Controls and monitors',
        '- Focuses on systems',
        '- Maintains stability',
        '',
        'Great leaders combine both skill sets.',
      ],
    },
  ]

  for (const pdf of pdfs) {
    const buffer = createPDF(pdf.title, pdf.lines)
    const media = await payload.create({
      collection: 'media',
      data: { alt: pdf.alt },
      file: { data: buffer, mimetype: 'application/pdf', name: pdf.name, size: buffer.length },
    })
    pdfFiles[pdf.name] = media.id as number
    payload.logger.info(`  Created ${pdf.name}`)
  }

  // ─── Departments ───────────────────────────────────────────────

  const engineering = await payload.create({
    collection: 'departments',
    data: { name: 'Engineering', description: 'Software engineering and platform development team' },
  })

  const sales = await payload.create({
    collection: 'departments',
    data: { name: 'Sales', description: 'Sales and business development team' },
  })

  const hr = await payload.create({
    collection: 'departments',
    data: { name: 'Human Resources', description: 'HR, talent acquisition, and employee experience' },
  })

  const operations = await payload.create({
    collection: 'departments',
    data: { name: 'Operations', description: 'Operations and logistics team' },
  })

  // ─── Users ─────────────────────────────────────────────────────

  const admin = await payload.create({
    collection: 'users',
    data: { email: 'admin@company.com', password: 'password123', name: 'Sarah Chen', role: 'admin' },
  })

  const trainingManager = await payload.create({
    collection: 'users',
    data: {
      email: 'training@company.com',
      password: 'password123',
      name: 'Michael Torres',
      role: 'training_manager',
      department: hr.id,
    },
  })

  const instructor1 = await payload.create({
    collection: 'users',
    data: { email: 'instructor1@company.com', password: 'password123', name: 'Dr. Priya Patel', role: 'instructor' },
  })

  const instructor2 = await payload.create({
    collection: 'users',
    data: { email: 'instructor2@company.com', password: 'password123', name: 'James Wilson', role: 'instructor' },
  })

  const engManager = await payload.create({
    collection: 'users',
    data: {
      email: 'eng.manager@company.com',
      password: 'password123',
      name: 'Alex Kim',
      role: 'department_manager',
      department: engineering.id,
    },
  })

  const salesManager = await payload.create({
    collection: 'users',
    data: {
      email: 'sales.manager@company.com',
      password: 'password123',
      name: 'Lisa Park',
      role: 'department_manager',
      department: sales.id,
    },
  })

  await payload.update({ collection: 'departments', id: engineering.id, data: { manager: engManager.id } })
  await payload.update({ collection: 'departments', id: sales.id, data: { manager: salesManager.id } })

  const learner1 = await payload.create({
    collection: 'users',
    data: {
      email: 'dev1@company.com',
      password: 'password123',
      name: 'Jordan Rivera',
      role: 'learner',
      department: engineering.id,
      manager: engManager.id,
    },
  })

  const learner2 = await payload.create({
    collection: 'users',
    data: {
      email: 'dev2@company.com',
      password: 'password123',
      name: 'Casey Morgan',
      role: 'learner',
      department: engineering.id,
      manager: engManager.id,
    },
  })

  const learner3 = await payload.create({
    collection: 'users',
    data: {
      email: 'sales1@company.com',
      password: 'password123',
      name: 'Taylor Brooks',
      role: 'learner',
      department: sales.id,
      manager: salesManager.id,
    },
  })

  const learner4 = await payload.create({
    collection: 'users',
    data: {
      email: 'sales2@company.com',
      password: 'password123',
      name: 'Sam Nguyen',
      role: 'learner',
      department: sales.id,
      manager: salesManager.id,
    },
  })

  const learner5 = await payload.create({
    collection: 'users',
    data: {
      email: 'ops1@company.com',
      password: 'password123',
      name: 'Avery Johnson',
      role: 'learner',
      department: operations.id,
    },
  })

  // ─── Course 1: Company Onboarding ──────────────────────────────

  const onboardingCourse = await payload.create({
    collection: 'courses',
    data: {
      title: 'New Employee Onboarding',
      description:
        'Welcome to the team! This course covers everything you need to know to get started — company culture, policies, tools, and key contacts.',
      category: 'onboarding',
      estimatedDuration: 120,
      createdBy: trainingManager.id,
      _status: 'published',
    },
  })

  const onboardMod1 = await payload.create({
    collection: 'modules',
    data: { title: 'Company Overview', course: onboardingCourse.id, order: 1 },
  })

  await payload.create({
    collection: 'lessons',
    data: {
      title: 'Our Mission & Values',
      module: onboardMod1.id,
      type: 'video',
      order: 1,
      duration: 15,
      ...(videoMedia['mission-values.mp4'] ? { video: videoMedia['mission-values.mp4'] } : {}),
    },
  })

  await payload.create({
    collection: 'lessons',
    data: {
      title: 'Organizational Structure',
      module: onboardMod1.id,
      type: 'document',
      order: 2,
      duration: 10,
      document: pdfFiles['org-structure.pdf'],
      content: richText(
        h('h2', 'Company Organizational Structure'),
        p(textNode('Understanding our organizational structure helps you know who to reach out to and how teams collaborate across the company.')),
        h('h3', 'Executive Team'),
        ul(['CEO - Jane Doe', 'CTO - John Smith', 'CFO - Maria Garcia', 'VP of People - David Lee']),
        h('h3', 'Department Structure'),
        p(textNode('Each department is led by a Department Manager who reports to a member of the executive team. Teams are organized into squads of 5-8 people.')),
        ul([
          'Engineering: 4 squads (Platform, Frontend, Backend, DevOps)',
          'Sales: 3 teams (Enterprise, SMB, Partnerships)',
          'HR: People Ops, Talent Acquisition, L&D',
          'Operations: Finance, Legal, Facilities',
        ]),
        p(textNode('Your manager is your primary point of contact for day-to-day questions. For cross-team collaboration, reach out directly to the relevant team lead.')),
      ),
    },
  })

  await payload.create({
    collection: 'lessons',
    data: {
      title: 'Company History & Culture',
      module: onboardMod1.id,
      type: 'document',
      order: 3,
      duration: 12,
      content: richText(
        h('h2', 'Our Story'),
        p(textNode('Founded in 2018, our company started with a simple mission: to make enterprise learning accessible and engaging for everyone.')),
        h('h3', 'Our Core Values'),
        ul([
          'Transparency: We communicate openly and honestly',
          'Growth mindset: We learn from failures and celebrate experimentation',
          'Customer obsession: Every decision starts with the user',
          'Collaboration: The best ideas come from diverse teams working together',
        ]),
        h('h3', 'Culture & Traditions'),
        p(textNode('We hold monthly all-hands meetings, quarterly hackathons, and annual offsites. Every Friday afternoon is dedicated to personal development and learning.')),
      ),
    },
  })

  const onboardMod2 = await payload.create({
    collection: 'modules',
    data: { title: 'Tools & Systems', course: onboardingCourse.id, order: 2 },
  })

  await payload.create({
    collection: 'lessons',
    data: {
      title: 'Setting Up Your Workstation',
      module: onboardMod2.id,
      type: 'document',
      order: 1,
      duration: 20,
      document: pdfFiles['workstation-setup.pdf'],
      content: richText(
        h('h2', 'Workstation Setup Guide'),
        p(textNode('Follow these steps to get your development environment ready on your first day.')),
        h('h3', 'Step 1: Collect Your Equipment'),
        p(textNode('Visit IT in Room 201 to collect your laptop, monitor, keyboard, and access badge. Bring a photo ID.')),
        h('h3', 'Step 2: Network & Accounts'),
        ul([
          'Connect to WiFi network: CorpNet-Secure (password provided by IT)',
          'Set up your corporate email account',
          'Enable two-factor authentication on all accounts',
          'Install the company VPN client for remote access',
        ]),
        h('h3', 'Step 3: Required Software'),
        p(textNode('Use the Self-Service Portal to install: Slack, VS Code, Docker Desktop, 1Password, and Zoom. Engineering team members should also install Node.js, Git, and PostgreSQL.')),
      ),
    },
  })

  await payload.create({
    collection: 'lessons',
    data: {
      title: 'Communication Tools (Slack, Email, Calendar)',
      module: onboardMod2.id,
      type: 'document',
      order: 2,
      duration: 15,
      content: richText(
        h('h2', 'Communication Tools Guide'),
        h('h3', 'Slack'),
        p(textNode('Slack is our primary communication tool. Here are the key channels to join:')),
        ul([
          '#general - Company-wide announcements',
          '#random - Water cooler chat',
          '#your-team - Your team channel (ask your manager)',
          '#help-it - IT support requests',
          '#help-hr - HR questions',
        ]),
        h('h3', 'Email'),
        p(textNode('Use email for external communication and formal internal correspondence. Keep Slack for quick discussions.')),
        h('h3', 'Calendar'),
        p(textNode('Block focus time on your calendar. Accept meeting invites promptly. All recurring meetings should have an agenda linked in the invite.')),
      ),
    },
  })

  const onboardQuizLesson = await payload.create({
    collection: 'lessons',
    data: {
      title: 'Onboarding Knowledge Check',
      module: onboardMod2.id,
      type: 'quiz',
      order: 3,
      duration: 10,
      quiz: {
        passingScore: 80,
        maxAttempts: 3,
        questions: [
          {
            questionText: 'What is the primary communication tool used by the company?',
            questionType: 'multiple_choice',
            options: [
              { text: 'Microsoft Teams', isCorrect: false },
              { text: 'Slack', isCorrect: true },
              { text: 'Discord', isCorrect: false },
              { text: 'Zoom Chat', isCorrect: false },
            ],
          },
          {
            questionText: 'New employees must complete onboarding within the first 30 days.',
            questionType: 'true_false',
            options: [
              { text: 'True', isCorrect: true },
              { text: 'False', isCorrect: false },
            ],
          },
          {
            questionText: 'Who should you contact for IT-related issues?',
            questionType: 'multiple_choice',
            options: [
              { text: 'Your direct manager', isCorrect: false },
              { text: 'The IT helpdesk', isCorrect: true },
              { text: 'The CEO', isCorrect: false },
              { text: 'Human Resources', isCorrect: false },
            ],
          },
          {
            questionText: 'Where do you collect your equipment on the first day?',
            questionType: 'multiple_choice',
            options: [
              { text: 'Reception desk', isCorrect: false },
              { text: 'Your manager\'s office', isCorrect: false },
              { text: 'IT in Room 201', isCorrect: true },
              { text: 'The mailroom', isCorrect: false },
            ],
          },
          {
            questionText: 'Which WiFi network should you connect to?',
            questionType: 'multiple_choice',
            options: [
              { text: 'Guest-WiFi', isCorrect: false },
              { text: 'CorpNet-Open', isCorrect: false },
              { text: 'CorpNet-Secure', isCorrect: true },
              { text: 'Company-5G', isCorrect: false },
            ],
          },
        ],
      },
    },
  })

  // ─── Course 2: Workplace Safety ────────────────────────────────

  const safetyCourse = await payload.create({
    collection: 'courses',
    data: {
      title: 'Workplace Safety & Emergency Procedures',
      description:
        'Mandatory safety training covering emergency evacuation procedures, fire safety, first aid basics, and reporting workplace hazards.',
      category: 'safety',
      estimatedDuration: 60,
      createdBy: instructor1.id,
      _status: 'published',
    },
  })

  const safetyMod1 = await payload.create({
    collection: 'modules',
    data: { title: 'Emergency Procedures', course: safetyCourse.id, order: 1 },
  })

  await payload.create({
    collection: 'lessons',
    data: {
      title: 'Fire Evacuation Plan',
      module: safetyMod1.id,
      type: 'video',
      order: 1,
      duration: 15,
      ...(videoMedia['fire-evacuation.mp4'] ? { video: videoMedia['fire-evacuation.mp4'] } : {}),
    },
  })

  await payload.create({
    collection: 'lessons',
    data: {
      title: 'First Aid Basics',
      module: safetyMod1.id,
      type: 'document',
      order: 2,
      duration: 20,
      document: pdfFiles['first-aid-basics.pdf'],
      content: richText(
        h('h2', 'Workplace First Aid Essentials'),
        p(textNode('Every employee should know basic first aid. This lesson covers the essentials for handling common workplace emergencies.')),
        h('h3', 'Emergency Contacts'),
        ul(['Emergency services: 911', 'Internal emergency line: ext. 5555', 'Nearest hospital: City General (0.5 miles)']),
        h('h3', 'CPR Steps (Hands-Only)'),
        ul([
          'Check the scene is safe',
          'Call 911 or ask someone to call',
          'Place heel of hand on center of chest',
          'Push hard and fast (100-120 compressions/min)',
          'Continue until help arrives',
        ]),
        h('h3', 'AED Locations'),
        p(textNode('Automated External Defibrillators are located in the main lobby, Floor 2 kitchen area, and the gym. All AEDs have voice instructions.')),
      ),
    },
  })

  const safetyMod2 = await payload.create({
    collection: 'modules',
    data: { title: 'Hazard Awareness', course: safetyCourse.id, order: 2 },
  })

  await payload.create({
    collection: 'lessons',
    data: {
      title: 'Identifying Workplace Hazards',
      module: safetyMod2.id,
      type: 'document',
      order: 1,
      duration: 15,
      content: richText(
        h('h2', 'Common Workplace Hazards'),
        p(textNode('Recognizing hazards before they cause harm is everyone\'s responsibility.')),
        h('h3', 'Physical Hazards'),
        ul(['Wet floors and tripping hazards', 'Poor lighting in stairwells', 'Blocked fire exits', 'Unsecured heavy objects on shelves']),
        h('h3', 'Ergonomic Hazards'),
        ul(['Incorrect monitor height', 'Poor chair adjustment', 'Repetitive strain from typing', 'Inadequate desk lighting']),
        h('h3', 'Reporting'),
        p(textNode('Report any hazard immediately via the Safety Portal or email safety@company.com. All reports are anonymous and taken seriously.')),
      ),
    },
  })

  await payload.create({
    collection: 'lessons',
    data: {
      title: 'Safety Quiz',
      module: safetyMod2.id,
      type: 'quiz',
      order: 2,
      duration: 10,
      quiz: {
        passingScore: 100,
        maxAttempts: 5,
        questions: [
          {
            questionText: 'What is the first thing you should do when you hear the fire alarm?',
            questionType: 'multiple_choice',
            options: [
              { text: 'Gather your belongings', isCorrect: false },
              { text: 'Proceed to the nearest exit calmly', isCorrect: true },
              { text: 'Call 911', isCorrect: false },
              { text: 'Wait for further instructions', isCorrect: false },
            ],
          },
          {
            questionText: 'You should use an elevator during a fire evacuation.',
            questionType: 'true_false',
            options: [
              { text: 'True', isCorrect: false },
              { text: 'False', isCorrect: true },
            ],
          },
          {
            questionText: 'How many chest compressions per minute should you aim for during CPR?',
            questionType: 'multiple_choice',
            options: [
              { text: '60-80', isCorrect: false },
              { text: '80-100', isCorrect: false },
              { text: '100-120', isCorrect: true },
              { text: '120-140', isCorrect: false },
            ],
          },
          {
            questionText: 'Where can you find AED devices in the building?',
            questionType: 'multiple_choice',
            options: [
              { text: 'Only in the security office', isCorrect: false },
              { text: 'Main lobby, Floor 2 kitchen, and gym', isCorrect: true },
              { text: 'Every floor near the elevators', isCorrect: false },
              { text: 'Only in the first aid room', isCorrect: false },
            ],
          },
          {
            questionText: 'All employees are responsible for reporting workplace hazards.',
            questionType: 'true_false',
            options: [
              { text: 'True', isCorrect: true },
              { text: 'False', isCorrect: false },
            ],
          },
        ],
      },
    },
  })

  // ─── Course 3: Data Privacy & Compliance ───────────────────────

  const complianceCourse = await payload.create({
    collection: 'courses',
    data: {
      title: 'Data Privacy & GDPR Compliance',
      description:
        'Learn about data protection regulations, GDPR requirements, handling personal data, and your responsibilities as an employee.',
      category: 'compliance',
      estimatedDuration: 90,
      createdBy: instructor1.id,
      _status: 'published',
    },
  })

  const compMod1 = await payload.create({
    collection: 'modules',
    data: { title: 'Understanding GDPR', course: complianceCourse.id, order: 1 },
  })

  await payload.create({
    collection: 'lessons',
    data: {
      title: 'What is GDPR?',
      module: compMod1.id,
      type: 'document',
      order: 1,
      duration: 20,
      document: pdfFiles['gdpr-guide.pdf'],
      content: richText(
        h('h2', 'General Data Protection Regulation (GDPR)'),
        p(textNode('The GDPR is a comprehensive data protection law that came into effect on May 25, 2018. It applies to all organizations that process personal data of EU residents, regardless of where the organization is based.')),
        h('h3', 'What is Personal Data?'),
        p(textNode('Any information relating to an identified or identifiable person, including:')),
        ul(['Name and email address', 'IP addresses and cookie identifiers', 'Location data', 'Health and biometric data', 'Financial information']),
        h('h3', 'Key Rights of Data Subjects'),
        ul([
          'Right to access: Know what data is collected about you',
          'Right to rectification: Correct inaccurate data',
          'Right to erasure: Request deletion of your data',
          'Right to data portability: Transfer your data',
          'Right to object: Opt out of certain processing',
        ]),
      ),
    },
  })

  await payload.create({
    collection: 'lessons',
    data: {
      title: 'Key Principles of Data Protection',
      module: compMod1.id,
      type: 'document',
      order: 2,
      duration: 25,
      document: pdfFiles['data-protection-principles.pdf'],
      content: richText(
        h('h2', 'The 7 Principles of GDPR'),
        p(textNode('All data processing must comply with these seven principles:')),
        ul([
          'Lawfulness, fairness, and transparency: Process data legally and openly',
          'Purpose limitation: Collect data only for specified, explicit purposes',
          'Data minimisation: Only collect data that is necessary',
          'Accuracy: Keep personal data accurate and up to date',
          'Storage limitation: Do not keep data longer than needed',
          'Integrity and confidentiality: Protect data with appropriate security',
          'Accountability: Be able to demonstrate compliance',
        ]),
        p(textNode('As an employee, you are expected to apply these principles in your daily work whenever you handle personal data of customers, partners, or colleagues.', 1)),
      ),
    },
  })

  const compMod2 = await payload.create({
    collection: 'modules',
    data: { title: 'Practical Application', course: complianceCourse.id, order: 2 },
  })

  await payload.create({
    collection: 'lessons',
    data: {
      title: 'Handling Personal Data in Daily Work',
      module: compMod2.id,
      type: 'document',
      order: 1,
      duration: 20,
      document: pdfFiles['handling-personal-data.pdf'],
      content: richText(
        h('h2', 'Practical Data Handling Guidelines'),
        p(textNode('Every employee who handles personal data must follow these guidelines to ensure compliance.')),
        h('h3', 'Best Practices'),
        ul([
          'Always encrypt sensitive files before sharing',
          'Use only approved tools and platforms for data processing',
          'Lock your screen whenever you leave your desk',
          'Never share login credentials with anyone',
          'Use strong, unique passwords for each system',
        ]),
        h('h3', 'Common Mistakes to Avoid'),
        ul([
          'Sending personal data via unencrypted email',
          'Storing customer data on personal USB drives',
          'Accessing data that is not needed for your role',
          'Sharing spreadsheets with personal data via public links',
        ]),
      ),
    },
  })

  await payload.create({
    collection: 'lessons',
    data: {
      title: 'Data Breach Reporting Procedure',
      module: compMod2.id,
      type: 'document',
      order: 2,
      duration: 15,
      document: pdfFiles['data-breach-procedure.pdf'],
      content: richText(
        h('h2', 'Data Breach Response Protocol'),
        p(textNode('A data breach is any unauthorized access, disclosure, or loss of personal data. Quick action is critical.')),
        h('h3', 'Response Steps'),
        ul([
          '1. IDENTIFY: Recognize and confirm the breach',
          '2. CONTAIN: Take immediate steps to stop further data loss',
          '3. REPORT: Notify the DPO within 4 hours internally',
          '4. AUTHORITY: DPO reports to supervisory authority within 72 hours',
          '5. DOCUMENT: Record all details of the incident',
          '6. NOTIFY: Inform affected individuals if high risk',
        ]),
        p(textNode('Contact the Data Protection Officer: dpo@company.com or ext. 7777', 1)),
      ),
    },
  })

  await payload.create({
    collection: 'lessons',
    data: {
      title: 'GDPR Compliance Quiz',
      module: compMod2.id,
      type: 'quiz',
      order: 3,
      duration: 10,
      quiz: {
        passingScore: 80,
        maxAttempts: 3,
        questions: [
          {
            questionText: 'GDPR applies only to companies based in the EU.',
            questionType: 'true_false',
            options: [
              { text: 'True', isCorrect: false },
              { text: 'False', isCorrect: true },
            ],
          },
          {
            questionText: 'How quickly must a data breach be reported to the supervisory authority?',
            questionType: 'multiple_choice',
            options: [
              { text: '24 hours', isCorrect: false },
              { text: '72 hours', isCorrect: true },
              { text: '7 days', isCorrect: false },
              { text: '30 days', isCorrect: false },
            ],
          },
          {
            questionText: 'Which of the following is a valid legal basis for processing personal data under GDPR?',
            questionType: 'multiple_choice',
            options: [
              { text: 'Company convenience', isCorrect: false },
              { text: 'Consent of the data subject', isCorrect: true },
              { text: 'Manager approval', isCorrect: false },
              { text: 'Company tradition', isCorrect: false },
            ],
          },
          {
            questionText: 'What is the "Right to Erasure" also known as?',
            questionType: 'multiple_choice',
            options: [
              { text: 'Right to forget', isCorrect: false },
              { text: 'Right to be forgotten', isCorrect: true },
              { text: 'Right to delete', isCorrect: false },
              { text: 'Right to remove', isCorrect: false },
            ],
          },
          {
            questionText: 'Personal data includes IP addresses and cookie identifiers.',
            questionType: 'true_false',
            options: [
              { text: 'True', isCorrect: true },
              { text: 'False', isCorrect: false },
            ],
          },
          {
            questionText: 'How many principles does GDPR have for data processing?',
            questionType: 'multiple_choice',
            options: [
              { text: '5', isCorrect: false },
              { text: '6', isCorrect: false },
              { text: '7', isCorrect: true },
              { text: '8', isCorrect: false },
            ],
          },
        ],
      },
    },
  })

  // ─── Course 4: Leadership Essentials (draft) ───────────────────

  const leadershipCourse = await payload.create({
    collection: 'courses',
    data: {
      title: 'Leadership Essentials for New Managers',
      description:
        'A comprehensive guide to effective leadership — covering communication, delegation, conflict resolution, and building high-performing teams.',
      category: 'leadership',
      estimatedDuration: 180,
      createdBy: instructor2.id,
      _status: 'draft',
    },
  })

  const leadMod1 = await payload.create({
    collection: 'modules',
    data: { title: 'Foundations of Leadership', course: leadershipCourse.id, order: 1 },
  })

  await payload.create({
    collection: 'lessons',
    data: {
      title: 'Leadership vs Management',
      module: leadMod1.id,
      type: 'document',
      order: 1,
      duration: 25,
      document: pdfFiles['leadership-vs-management.pdf'],
      content: richText(
        h('h2', 'Leadership vs Management: What\'s the Difference?'),
        p(textNode('Many people use "leader" and "manager" interchangeably, but they represent distinct skill sets that complement each other.')),
        h('h3', 'Leadership'),
        ul([
          'Sets vision and direction for the team',
          'Inspires and motivates through influence',
          'Focuses on people and relationships',
          'Drives change and innovation',
          'Asks "what" and "why"',
        ]),
        h('h3', 'Management'),
        ul([
          'Plans, organizes, and coordinates work',
          'Controls and monitors processes',
          'Focuses on systems and structure',
          'Maintains stability and efficiency',
          'Asks "how" and "when"',
        ]),
        p(textNode('The best managers combine both leadership and management skills. This course will help you develop both.', 1)),
      ),
    },
  })

  await payload.create({
    collection: 'lessons',
    data: {
      title: 'Effective Communication',
      module: leadMod1.id,
      type: 'video',
      order: 2,
      duration: 30,
      ...(videoMedia['effective-communication.mp4'] ? { video: videoMedia['effective-communication.mp4'] } : {}),
    },
  })

  await payload.create({
    collection: 'lessons',
    data: {
      title: 'Active Listening & Feedback',
      module: leadMod1.id,
      type: 'document',
      order: 3,
      duration: 20,
      content: richText(
        h('h2', 'The Art of Active Listening'),
        p(textNode('Active listening is the foundation of effective communication. It involves fully concentrating on what is being said rather than just hearing the words.')),
        h('h3', 'Active Listening Techniques'),
        ul([
          'Maintain eye contact and open body language',
          'Avoid interrupting — let the speaker finish',
          'Paraphrase back what you heard to confirm understanding',
          'Ask clarifying questions',
          'Take notes during important conversations',
        ]),
        h('h3', 'Giving Constructive Feedback'),
        p(textNode('Use the SBI model for delivering feedback:')),
        ul([
          'Situation: Describe the specific situation',
          'Behavior: Describe the observable behavior',
          'Impact: Explain the impact of the behavior',
        ]),
        p(textNode('Example: "In yesterday\'s standup (situation), when you presented the project update without data (behavior), the team was unsure about our actual progress (impact)."')),
      ),
    },
  })

  const leadMod2 = await payload.create({
    collection: 'modules',
    data: { title: 'Team Building & Delegation', course: leadershipCourse.id, order: 2 },
  })

  await payload.create({
    collection: 'lessons',
    data: {
      title: 'Delegation Strategies',
      module: leadMod2.id,
      type: 'document',
      order: 1,
      duration: 25,
      content: richText(
        h('h2', 'Effective Delegation'),
        p(textNode('Delegation is not about offloading work — it\'s about empowering your team and developing their skills.')),
        h('h3', 'When to Delegate'),
        ul([
          'When someone else can do it 80% as well as you',
          'When the task is a growth opportunity for a team member',
          'When you need to focus on higher-priority strategic work',
          'When the task is recurring and can be systematized',
        ]),
        h('h3', 'The SMART Delegation Framework'),
        ul([
          'Specific: Clearly define what needs to be done',
          'Measurable: Define success criteria',
          'Achievable: Ensure they have the skills and resources',
          'Relevant: Connect the task to their growth goals',
          'Time-bound: Set clear deadlines and checkpoints',
        ]),
      ),
    },
  })

  await payload.create({
    collection: 'lessons',
    data: {
      title: 'Building High-Performing Teams',
      module: leadMod2.id,
      type: 'document',
      order: 2,
      duration: 30,
      content: richText(
        h('h2', 'What Makes a High-Performing Team?'),
        p(textNode('High-performing teams share key characteristics that can be intentionally cultivated.')),
        h('h3', 'The Five Pillars'),
        ul([
          'Psychological Safety: Team members feel safe to take risks',
          'Dependability: Everyone delivers quality work on time',
          'Structure & Clarity: Clear roles, plans, and goals',
          'Meaning: The work is personally important to team members',
          'Impact: The team believes their work matters',
        ]),
        h('h3', 'Practical Actions'),
        ul([
          'Hold regular 1-on-1s with each team member',
          'Celebrate wins — both big and small',
          'Address conflicts early and directly',
          'Create opportunities for team bonding',
          'Set team goals collaboratively',
        ]),
      ),
    },
  })

  await payload.create({
    collection: 'lessons',
    data: {
      title: 'Leadership Fundamentals Quiz',
      module: leadMod2.id,
      type: 'quiz',
      order: 3,
      duration: 15,
      quiz: {
        passingScore: 70,
        maxAttempts: 3,
        questions: [
          {
            questionText: 'Which of the following best describes "leadership" vs "management"?',
            questionType: 'multiple_choice',
            options: [
              { text: 'Leaders focus on systems, managers focus on people', isCorrect: false },
              { text: 'Leaders inspire change, managers maintain stability', isCorrect: true },
              { text: 'Leaders and managers are the same thing', isCorrect: false },
              { text: 'Leaders work alone, managers work with teams', isCorrect: false },
            ],
          },
          {
            questionText: 'What does the "I" in the SBI feedback model stand for?',
            questionType: 'multiple_choice',
            options: [
              { text: 'Intention', isCorrect: false },
              { text: 'Impact', isCorrect: true },
              { text: 'Improvement', isCorrect: false },
              { text: 'Insight', isCorrect: false },
            ],
          },
          {
            questionText: 'You should delegate a task when someone else can do it at least 80% as well as you.',
            questionType: 'true_false',
            options: [
              { text: 'True', isCorrect: true },
              { text: 'False', isCorrect: false },
            ],
          },
          {
            questionText: 'Which is NOT one of the five pillars of high-performing teams?',
            questionType: 'multiple_choice',
            options: [
              { text: 'Psychological Safety', isCorrect: false },
              { text: 'Dependability', isCorrect: false },
              { text: 'Competition', isCorrect: true },
              { text: 'Structure & Clarity', isCorrect: false },
            ],
          },
          {
            questionText: 'Active listening involves paraphrasing back what you heard to confirm understanding.',
            questionType: 'true_false',
            options: [
              { text: 'True', isCorrect: true },
              { text: 'False', isCorrect: false },
            ],
          },
        ],
      },
    },
  })

  // ─── Course 5: Technical — API Security ────────────────────────

  const techCourse = await payload.create({
    collection: 'courses',
    data: {
      title: 'API Security Best Practices',
      description:
        'Learn how to secure REST APIs — authentication, authorization, rate limiting, input validation, and common vulnerability prevention.',
      category: 'technical',
      estimatedDuration: 150,
      createdBy: instructor2.id,
      _status: 'published',
    },
  })

  const techMod1 = await payload.create({
    collection: 'modules',
    data: { title: 'Authentication & Authorization', course: techCourse.id, order: 1 },
  })

  const techLesson1 = await payload.create({
    collection: 'lessons',
    data: {
      title: 'OAuth 2.0 and JWT',
      module: techMod1.id,
      type: 'video',
      order: 1,
      duration: 30,
      ...(videoMedia['oauth-jwt.mp4'] ? { video: videoMedia['oauth-jwt.mp4'] } : {}),
    },
  })

  const techLesson2 = await payload.create({
    collection: 'lessons',
    data: {
      title: 'Role-Based Access Control',
      module: techMod1.id,
      type: 'document',
      order: 2,
      duration: 25,
      document: pdfFiles['rbac-guide.pdf'],
      content: richText(
        h('h2', 'Role-Based Access Control (RBAC)'),
        p(textNode('RBAC is a method of restricting system access based on the roles of individual users within an organization.')),
        h('h3', 'Principle of Least Privilege'),
        p(textNode('Every user should have only the minimum level of access needed to perform their job function. This minimizes the attack surface and limits potential damage from compromised accounts.')),
        h('h3', 'Common Role Patterns'),
        ul([
          'Admin: Full system access, user management',
          'Editor: Create and modify content, no system settings',
          'Viewer: Read-only access to content',
          'Guest: Limited access to public resources',
        ]),
        h('h3', 'Implementation Tips'),
        ul([
          'Use role-based rather than user-based permissions',
          'Implement role hierarchies where appropriate',
          'Audit permissions regularly',
          'Log all access control decisions',
        ]),
      ),
    },
  })

  await payload.create({
    collection: 'lessons',
    data: {
      title: 'Authentication Methods Quiz',
      module: techMod1.id,
      type: 'quiz',
      order: 3,
      duration: 10,
      quiz: {
        passingScore: 70,
        maxAttempts: 3,
        questions: [
          {
            questionText: 'What does JWT stand for?',
            questionType: 'multiple_choice',
            options: [
              { text: 'Java Web Technology', isCorrect: false },
              { text: 'JSON Web Token', isCorrect: true },
              { text: 'JavaScript Worker Thread', isCorrect: false },
              { text: 'JSON Web Transfer', isCorrect: false },
            ],
          },
          {
            questionText: 'OAuth 2.0 is an authorization framework, not an authentication framework.',
            questionType: 'true_false',
            options: [
              { text: 'True', isCorrect: true },
              { text: 'False', isCorrect: false },
            ],
          },
          {
            questionText: 'Which principle states users should have minimum required access?',
            questionType: 'multiple_choice',
            options: [
              { text: 'Principle of Maximum Security', isCorrect: false },
              { text: 'Principle of Least Privilege', isCorrect: true },
              { text: 'Principle of Zero Trust', isCorrect: false },
              { text: 'Principle of Default Deny', isCorrect: false },
            ],
          },
        ],
      },
    },
  })

  const techMod2 = await payload.create({
    collection: 'modules',
    data: { title: 'Common Vulnerabilities', course: techCourse.id, order: 2 },
  })

  const techLesson3 = await payload.create({
    collection: 'lessons',
    data: {
      title: 'SQL Injection Prevention',
      module: techMod2.id,
      type: 'document',
      order: 1,
      duration: 25,
      document: pdfFiles['sql-injection.pdf'],
      content: richText(
        h('h2', 'SQL Injection: Understanding & Prevention'),
        p(textNode('SQL injection is one of the most common and dangerous web application vulnerabilities. It occurs when untrusted data is sent to an interpreter as part of a command or query.')),
        h('h3', 'How It Works'),
        p(textNode('An attacker inserts malicious SQL code into input fields that are directly concatenated into SQL queries. This can lead to unauthorized data access, data modification, or even complete system compromise.')),
        h('h3', 'Prevention Methods'),
        ul([
          'Always use parameterized queries or prepared statements',
          'Use an ORM (Prisma, Drizzle, TypeORM) instead of raw SQL',
          'Validate and sanitize all user input',
          'Use database accounts with minimal privileges',
          'Enable Web Application Firewall (WAF) rules',
          'Regularly test with automated security scanning tools',
        ]),
      ),
    },
  })

  const techLesson4 = await payload.create({
    collection: 'lessons',
    data: {
      title: 'Rate Limiting & DDoS Protection',
      module: techMod2.id,
      type: 'document',
      order: 2,
      duration: 20,
      document: pdfFiles['rate-limiting.pdf'],
      content: richText(
        h('h2', 'Rate Limiting & DDoS Protection'),
        p(textNode('Rate limiting is essential for protecting APIs from abuse and ensuring fair usage across all consumers.')),
        h('h3', 'Common Algorithms'),
        ul([
          'Fixed Window: Simple counter resets at fixed intervals',
          'Sliding Window: Smoother rate limiting across time boundaries',
          'Token Bucket: Allows bursts up to a maximum, then throttles',
          'Leaky Bucket: Processes requests at a constant rate',
        ]),
        h('h3', 'Standard Rate Limit Headers'),
        ul([
          'X-RateLimit-Limit: Maximum requests allowed',
          'X-RateLimit-Remaining: Requests remaining in window',
          'X-RateLimit-Reset: When the limit resets (epoch)',
        ]),
        p(textNode('Return HTTP 429 Too Many Requests when the limit is exceeded. Include a Retry-After header to help clients back off gracefully.')),
      ),
    },
  })

  await payload.create({
    collection: 'lessons',
    data: {
      title: 'API Security Assessment',
      module: techMod2.id,
      type: 'quiz',
      order: 3,
      duration: 15,
      quiz: {
        passingScore: 70,
        maxAttempts: 3,
        questions: [
          {
            questionText: 'Which token type is commonly used for stateless API authentication?',
            questionType: 'multiple_choice',
            options: [
              { text: 'Session cookie', isCorrect: false },
              { text: 'JWT (JSON Web Token)', isCorrect: true },
              { text: 'API key only', isCorrect: false },
              { text: 'Basic auth', isCorrect: false },
            ],
          },
          {
            questionText: 'Parameterized queries help prevent SQL injection attacks.',
            questionType: 'true_false',
            options: [
              { text: 'True', isCorrect: true },
              { text: 'False', isCorrect: false },
            ],
          },
          {
            questionText: 'What is the primary purpose of rate limiting?',
            questionType: 'multiple_choice',
            options: [
              { text: 'Improve page load speed', isCorrect: false },
              { text: 'Prevent abuse and DDoS attacks', isCorrect: true },
              { text: 'Track user analytics', isCorrect: false },
              { text: 'Encrypt API responses', isCorrect: false },
            ],
          },
          {
            questionText: 'What HTTP status code should be returned when a rate limit is exceeded?',
            questionType: 'multiple_choice',
            options: [
              { text: '401 Unauthorized', isCorrect: false },
              { text: '403 Forbidden', isCorrect: false },
              { text: '429 Too Many Requests', isCorrect: true },
              { text: '503 Service Unavailable', isCorrect: false },
            ],
          },
          {
            questionText: 'Using an ORM eliminates the need for input validation.',
            questionType: 'true_false',
            options: [
              { text: 'True', isCorrect: false },
              { text: 'False', isCorrect: true },
            ],
          },
        ],
      },
    },
  })

  // ─── Enrollments ───────────────────────────────────────────────

  const allLearners = [learner1, learner2, learner3, learner4, learner5]
  for (const learner of allLearners) {
    await payload.create({
      collection: 'enrollments',
      data: { user: learner.id, course: onboardingCourse.id, enrolledBy: trainingManager.id },
    })
  }

  const engLearners = [learner1, learner2]
  for (const learner of engLearners) {
    await payload.create({
      collection: 'enrollments',
      data: { user: learner.id, course: techCourse.id, enrolledBy: trainingManager.id },
    })
  }

  for (const learner of allLearners) {
    await payload.create({
      collection: 'enrollments',
      data: { user: learner.id, course: safetyCourse.id, enrolledBy: trainingManager.id },
    })
    await payload.create({
      collection: 'enrollments',
      data: { user: learner.id, course: complianceCourse.id, enrolledBy: trainingManager.id },
    })
  }

  // ─── Simulate progress for learner1 (Jordan Rivera) ────────────

  const jordanOnboardEnrollment = (
    await payload.find({
      collection: 'enrollments',
      where: { and: [{ user: { equals: learner1.id } }, { course: { equals: onboardingCourse.id } }] },
      limit: 1,
    })
  ).docs[0]

  const onboardModules = await payload.find({
    collection: 'modules',
    where: { course: { equals: onboardingCourse.id } },
    limit: 100,
  })
  const onboardModuleIds = onboardModules.docs.map((m) => m.id)
  const onboardLessons = await payload.find({
    collection: 'lessons',
    where: { module: { in: onboardModuleIds } },
    limit: 100,
  })

  for (const lesson of onboardLessons.docs) {
    await payload.create({
      collection: 'lesson-progress',
      data: {
        user: learner1.id,
        lesson: lesson.id,
        enrollment: jordanOnboardEnrollment.id,
        status: 'completed',
        timeSpent: Math.floor(Math.random() * 600) + 300,
        ...(lesson.type === 'quiz' ? { quizScore: 90, attempts: 1 } : {}),
      },
    })
  }

  const jordanTechEnrollment = (
    await payload.find({
      collection: 'enrollments',
      where: { and: [{ user: { equals: learner1.id } }, { course: { equals: techCourse.id } }] },
      limit: 1,
    })
  ).docs[0]

  await payload.create({
    collection: 'lesson-progress',
    data: { user: learner1.id, lesson: techLesson1.id, enrollment: jordanTechEnrollment.id, status: 'completed', timeSpent: 1800 },
  })
  await payload.create({
    collection: 'lesson-progress',
    data: { user: learner1.id, lesson: techLesson2.id, enrollment: jordanTechEnrollment.id, status: 'completed', timeSpent: 1500 },
  })

  // ─── Simulate progress for learner3 (Taylor Brooks) ────────────

  const taylorSafetyEnrollment = (
    await payload.find({
      collection: 'enrollments',
      where: { and: [{ user: { equals: learner3.id } }, { course: { equals: safetyCourse.id } }] },
      limit: 1,
    })
  ).docs[0]

  const safetyModules = await payload.find({
    collection: 'modules',
    where: { course: { equals: safetyCourse.id } },
    limit: 100,
  })
  const safetyModuleIds = safetyModules.docs.map((m) => m.id)
  const safetyLessons = await payload.find({
    collection: 'lessons',
    where: { module: { in: safetyModuleIds } },
    limit: 100,
  })

  for (const lesson of safetyLessons.docs) {
    await payload.create({
      collection: 'lesson-progress',
      data: {
        user: learner3.id,
        lesson: lesson.id,
        enrollment: taylorSafetyEnrollment.id,
        status: 'completed',
        timeSpent: Math.floor(Math.random() * 600) + 300,
        ...(lesson.type === 'quiz' ? { quizScore: 100, attempts: 1 } : {}),
      },
    })
  }

  // ─── Compliance Assignments ────────────────────────────────────

  await payload.create({
    collection: 'compliance-assignments',
    data: {
      course: safetyCourse.id,
      assignedUsers: allLearners.map((l) => l.id),
      deadline: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
      isRequired: true,
      assignedBy: trainingManager.id,
      status: 'pending',
    },
  })

  await payload.create({
    collection: 'compliance-assignments',
    data: {
      course: complianceCourse.id,
      assignedUsers: allLearners.map((l) => l.id),
      deadline: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
      isRequired: true,
      assignedBy: trainingManager.id,
      status: 'overdue',
    },
  })

  await payload.create({
    collection: 'compliance-assignments',
    data: {
      course: onboardingCourse.id,
      assignedDepartment: engineering.id,
      assignedUsers: engLearners.map((l) => l.id),
      deadline: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString(),
      isRequired: true,
      assignedBy: trainingManager.id,
      status: 'pending',
    },
  })

  // ─── Certificates ──────────────────────────────────────────────

  await payload.create({
    collection: 'certificates',
    data: {
      user: learner1.id,
      course: onboardingCourse.id,
      issuedAt: new Date().toISOString(),
      certificateNumber: 'CERT-2026-001',
    },
  })

  await payload.create({
    collection: 'certificates',
    data: {
      user: learner3.id,
      course: safetyCourse.id,
      issuedAt: new Date().toISOString(),
      certificateNumber: 'CERT-2026-002',
    },
  })

  payload.logger.info('Seeding complete!')
  payload.logger.info('')
  payload.logger.info('Login credentials (all passwords: password123):')
  payload.logger.info('   Admin:              admin@company.com')
  payload.logger.info('   Training Manager:   training@company.com')
  payload.logger.info('   Instructor:         instructor1@company.com')
  payload.logger.info('   Dept Manager (Eng): eng.manager@company.com')
  payload.logger.info('   Learner (Jordan):   dev1@company.com')
  payload.logger.info('   Learner (Taylor):   sales1@company.com')
}
