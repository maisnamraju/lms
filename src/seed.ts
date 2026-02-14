import type { Payload } from 'payload'

export const seed = async (payload: Payload): Promise<void> => {
  payload.logger.info('🌱 Seeding database...')

  // Check if already seeded (admin user exists)
  const existingUsers = await payload.find({
    collection: 'users',
    where: { email: { equals: 'admin@company.com' } },
    limit: 1,
  })

  if (existingUsers.docs.length > 0) {
    payload.logger.info('Database already seeded. Skipping.')
    return
  }

  // ─── Departments ───────────────────────────────────────────────

  const engineering = await payload.create({
    collection: 'departments',
    data: {
      name: 'Engineering',
      description: 'Software engineering and platform development team',
    },
  })

  const sales = await payload.create({
    collection: 'departments',
    data: {
      name: 'Sales',
      description: 'Sales and business development team',
    },
  })

  const hr = await payload.create({
    collection: 'departments',
    data: {
      name: 'Human Resources',
      description: 'HR, talent acquisition, and employee experience',
    },
  })

  const operations = await payload.create({
    collection: 'departments',
    data: {
      name: 'Operations',
      description: 'Operations and logistics team',
    },
  })

  // ─── Users ─────────────────────────────────────────────────────

  const admin = await payload.create({
    collection: 'users',
    data: {
      email: 'admin@company.com',
      password: 'password123',
      name: 'Sarah Chen',
      role: 'admin',
    },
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
    data: {
      email: 'instructor1@company.com',
      password: 'password123',
      name: 'Dr. Priya Patel',
      role: 'instructor',
    },
  })

  const instructor2 = await payload.create({
    collection: 'users',
    data: {
      email: 'instructor2@company.com',
      password: 'password123',
      name: 'James Wilson',
      role: 'instructor',
    },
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

  // Update departments with managers
  await payload.update({ collection: 'departments', id: engineering.id, data: { manager: engManager.id } })
  await payload.update({ collection: 'departments', id: sales.id, data: { manager: salesManager.id } })

  // Learners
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
      type: 'document',
      order: 1,
      duration: 15,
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
      type: 'document',
      order: 1,
      duration: 15,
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
    },
  })

  await payload.create({
    collection: 'lessons',
    data: {
      title: 'Safety Quiz',
      module: safetyMod1.id,
      type: 'quiz',
      order: 3,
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
            questionText:
              'Which of the following is a valid legal basis for processing personal data under GDPR?',
            questionType: 'multiple_choice',
            options: [
              { text: 'Company convenience', isCorrect: false },
              { text: 'Consent of the data subject', isCorrect: true },
              { text: 'Manager approval', isCorrect: false },
              { text: 'Company tradition', isCorrect: false },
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
    },
  })

  await payload.create({
    collection: 'lessons',
    data: {
      title: 'Effective Communication',
      module: leadMod1.id,
      type: 'document',
      order: 2,
      duration: 30,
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
      type: 'document',
      order: 1,
      duration: 30,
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
        ],
      },
    },
  })

  // ─── Enrollments ───────────────────────────────────────────────

  // All employees get onboarding
  const allLearners = [learner1, learner2, learner3, learner4, learner5]
  for (const learner of allLearners) {
    await payload.create({
      collection: 'enrollments',
      data: {
        user: learner.id,
        course: onboardingCourse.id,
        enrolledBy: trainingManager.id,
      },
    })
  }

  // Engineering team gets API security
  const engLearners = [learner1, learner2]
  for (const learner of engLearners) {
    await payload.create({
      collection: 'enrollments',
      data: {
        user: learner.id,
        course: techCourse.id,
        enrolledBy: trainingManager.id,
      },
    })
  }

  // Everyone gets safety and compliance
  for (const learner of allLearners) {
    await payload.create({
      collection: 'enrollments',
      data: {
        user: learner.id,
        course: safetyCourse.id,
        enrolledBy: trainingManager.id,
      },
    })
    await payload.create({
      collection: 'enrollments',
      data: {
        user: learner.id,
        course: complianceCourse.id,
        enrolledBy: trainingManager.id,
      },
    })
  }

  // ─── Simulate some progress for learner1 (Jordan Rivera) ──────

  // Jordan has completed the onboarding course
  const jordanOnboardEnrollment = (
    await payload.find({
      collection: 'enrollments',
      where: {
        and: [{ user: { equals: learner1.id } }, { course: { equals: onboardingCourse.id } }],
      },
      limit: 1,
    })
  ).docs[0]

  // Get all onboarding lessons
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

  // Jordan is partway through API Security (completed 2 of 5 lessons)
  const jordanTechEnrollment = (
    await payload.find({
      collection: 'enrollments',
      where: {
        and: [{ user: { equals: learner1.id } }, { course: { equals: techCourse.id } }],
      },
      limit: 1,
    })
  ).docs[0]

  await payload.create({
    collection: 'lesson-progress',
    data: {
      user: learner1.id,
      lesson: techLesson1.id,
      enrollment: jordanTechEnrollment.id,
      status: 'completed',
      timeSpent: 1800,
    },
  })
  await payload.create({
    collection: 'lesson-progress',
    data: {
      user: learner1.id,
      lesson: techLesson2.id,
      enrollment: jordanTechEnrollment.id,
      status: 'completed',
      timeSpent: 1500,
    },
  })

  // ─── Simulate progress for learner3 (Taylor Brooks) ────────────

  // Taylor completed safety training
  const taylorSafetyEnrollment = (
    await payload.find({
      collection: 'enrollments',
      where: {
        and: [{ user: { equals: learner3.id } }, { course: { equals: safetyCourse.id } }],
      },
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

  // Safety training mandatory for everyone, deadline in 30 days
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

  // GDPR compliance mandatory, deadline already passed (overdue for most)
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

  // Onboarding mandatory for engineering dept, deadline in 14 days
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

  // Jordan completed onboarding — issue certificate
  await payload.create({
    collection: 'certificates',
    data: {
      user: learner1.id,
      course: onboardingCourse.id,
      issuedAt: new Date().toISOString(),
      certificateNumber: 'CERT-2026-001',
    },
  })

  // Taylor completed safety — issue certificate
  await payload.create({
    collection: 'certificates',
    data: {
      user: learner3.id,
      course: safetyCourse.id,
      issuedAt: new Date().toISOString(),
      certificateNumber: 'CERT-2026-002',
    },
  })

  payload.logger.info('✅ Seeding complete!')
  payload.logger.info('')
  payload.logger.info('📋 Login credentials (all passwords: password123):')
  payload.logger.info('   Admin:              admin@company.com')
  payload.logger.info('   Training Manager:   training@company.com')
  payload.logger.info('   Instructor:         instructor1@company.com')
  payload.logger.info('   Dept Manager (Eng): eng.manager@company.com')
  payload.logger.info('   Learner (Jordan):   dev1@company.com')
  payload.logger.info('   Learner (Taylor):   sales1@company.com')
}
