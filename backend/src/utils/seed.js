// Seeds the database with realistic demo data so the project is
// instantly demo-ready: departments, one user per role, and a spread of
// complaints across categories/locations/ages so every dashboard chart
// and the what-if simulation have real numbers to show.
//
// Run with: npm run seed  (from backend/)
require('dotenv').config();
const mongoose = require('mongoose');
const { connectDB, disconnectDB } = require('../config/db');
const User = require('../models/User');
const Department = require('../models/Department');
const Complaint = require('../models/Complaint');
const { computePriorityScore, estimateResolutionDays } = require('./priorityScore');

const DEMO_PASSWORD = 'DemoPass1'; // same for every seeded account, for easy viva login

// Roughly centered on a sample Indian city grid (Amritsar-ish coordinates)
// so the hotspot map has a believable spatial cluster.
const CENTER = { lat: 31.634, lng: 74.8723 };

function jitter(base, spreadKm = 3) {
  const spreadDeg = spreadKm / 111; // ~111km per degree latitude
  return base + (Math.random() - 0.5) * 2 * spreadDeg;
}

const COMPLAINT_SAMPLES = [
  { category: 'pothole', texts: [
    'Large pothole in the middle of the road causing traffic to swerve dangerously.',
    'Deep pothole near the bus stop, two-wheelers keep getting stuck.',
    'Road has caved in after the rains, big crater forming on the main road.',
  ]},
  { category: 'garbage', texts: [
    'Garbage has not been collected in a week, pile is overflowing onto the street.',
    'Dumping ground near the market is overflowing and smells terrible.',
    'Trash bins broken and waste scattered across the park entrance.',
  ]},
  { category: 'water_leakage', texts: [
    'Water pipe burst on the main road, water has been flowing for two days.',
    'Sewage leak near the residential colony, foul smell and health risk.',
    'Drinking water pipeline leaking and mixing with drainage water nearby.',
  ]},
  { category: 'streetlight', texts: [
    'Streetlight has been out for weeks, the lane is completely dark at night.',
    'Three streetlights in a row are not working near the park.',
    'Broken street light pole leaning dangerously over the footpath.',
  ]},
];

async function seed() {
  await connectDB();
  console.log('[seed] Connected. Clearing existing demo-relevant collections...');
  await Promise.all([User.deleteMany({}), Department.deleteMany({}), Complaint.deleteMany({})]);

  console.log('[seed] Creating departments...');
  const departments = await Department.insertMany([
    { name: 'Roads & Infrastructure', categories: ['pothole'], activeStaffCount: 4 },
    { name: 'Sanitation Department', categories: ['garbage'], activeStaffCount: 6 },
    { name: 'Water & Sewage Board', categories: ['water_leakage'], activeStaffCount: 3 },
    { name: 'Electrical Department', categories: ['streetlight'], activeStaffCount: 2 },
    { name: 'General Civic Affairs', categories: ['other'], activeStaffCount: 2 },
  ]);
  const deptByCategory = Object.fromEntries(
    departments.flatMap((d) => d.categories.map((c) => [c, d]))
  );

  console.log('[seed] Creating demo users...');
  const admin = await User.create({
    name: 'Admin User',
    email: 'admin@civicfix.ai',
    password: DEMO_PASSWORD,
    role: 'admin',
    isVerified: true,
  });

  const staffUsers = await Promise.all(
    departments.map((dept, i) =>
      User.create({
        name: `${dept.name} Staff`,
        email: `staff${i + 1}@civicfix.ai`,
        password: DEMO_PASSWORD,
        role: 'department_staff',
        department: dept._id,
        isVerified: true,
      })
    )
  );

  const citizens = await Promise.all(
    ['Asha Verma', 'Rohit Sharma', 'Priya Nair', 'Karan Mehta'].map((name, i) =>
      User.create({
        name,
        email: `citizen${i + 1}@civicfix.ai`,
        password: DEMO_PASSWORD,
        role: 'citizen',
        isVerified: true,
      })
    )
  );

  console.log('[seed] Creating complaints...');
  const now = Date.now();
  const complaintsToInsert = [];

  for (let i = 0; i < 60; i += 1) {
    const group = COMPLAINT_SAMPLES[i % COMPLAINT_SAMPLES.length];
    const description = group.texts[Math.floor(Math.random() * group.texts.length)];
    const category = group.category;
    const severity = ['low', 'medium', 'high'][Math.floor(Math.random() * 3)];
    const ageDays = Math.floor(Math.random() * 30); // 0-30 days old
    const createdAt = new Date(now - ageDays * 86400000);

    const duplicateCount = Math.random() < 0.3 ? Math.floor(Math.random() * 4) : 0;
    const { score, breakdown } = computePriorityScore({ severity, duplicateCount, category, ageDays });
    const estimatedResolutionDays = estimateResolutionDays(score);

    // Resolve ~60% of older complaints so analytics have real resolution-time data
    const isResolved = ageDays > 5 && Math.random() < 0.6;
    const resolvedAt = isResolved
      ? new Date(createdAt.getTime() + Math.random() * estimatedResolutionDays * 1.5 * 86400000)
      : null;

    const status = isResolved
      ? 'resolved'
      : ['assigned', 'in_progress'][Math.floor(Math.random() * 2)];

    const department = deptByCategory[category];
    const citizen = citizens[Math.floor(Math.random() * citizens.length)];

    const timeline = [
      { status: 'submitted', at: createdAt },
      { status: 'classified', at: new Date(createdAt.getTime() + 1000) },
      { status: 'assigned', at: new Date(createdAt.getTime() + 2000) },
    ];
    if (status === 'in_progress' || status === 'resolved') {
      timeline.push({ status: 'in_progress', at: new Date(createdAt.getTime() + 86400000) });
    }
    if (status === 'resolved') {
      timeline.push({ status: 'resolved', at: resolvedAt });
    }

    complaintsToInsert.push({
      citizen: citizen._id,
      description,
      location: {
        type: 'Point',
        coordinates: [jitter(CENTER.lng), jitter(CENTER.lat)],
      },
      category,
      categoryConfidence: 0.7 + Math.random() * 0.3,
      severity,
      severityScore: Math.random(),
      priorityScore: score,
      priorityBreakdown: breakdown,
      duplicateCount,
      isDuplicate: false,
      assignedDepartment: department._id,
      status,
      timeline,
      resolvedAt,
      estimatedResolutionDays,
      createdAt,
      updatedAt: resolvedAt || createdAt,
    });
  }

  await Complaint.insertMany(complaintsToInsert);

  console.log('\n[seed] Done! Demo accounts (all use password: ' + DEMO_PASSWORD + '):');
  console.log(`  Admin:    ${admin.email}`);
  staffUsers.forEach((s) => console.log(`  Staff:    ${s.email}  (${departments.find(d => String(d._id) === String(s.department)).name})`));
  citizens.forEach((c) => console.log(`  Citizen:  ${c.email}`));
  console.log(`\n[seed] Inserted ${complaintsToInsert.length} demo complaints across ${departments.length} departments.`);

  await disconnectDB();
  process.exit(0);
}

seed().catch((err) => {
  console.error('[seed] Failed:', err);
  process.exit(1);
});
