import { EventAtAGlanceSummary } from '../types/ai';
import { EventAgendaItem } from '../types/event';

export interface EventDetailEnrichment {
  shortDescription: string;
  fullDescription: string[];
  venueLocationDetail: string;
  organiserDescription: string;
  organiserContactEmail?: string;
  registrationDeadline?: string;
  agenda?: EventAgendaItem[];
  atAGlance: Omit<EventAtAGlanceSummary, 'eventId' | 'available' | 'source'>;
}

export const MOCK_EVENT_DETAILS_MAP: Record<string, EventDetailEnrichment> = {
  evt_01: {
    shortDescription:
      '24-hour student software and AI prototyping sprint at FSKTM solving real Universiti Malaya campus challenges.',
    fullDescription: [
      'UM Hackathon 2026: Smart Campus Edition brings together undergraduate builders, designers, and problem-solvers across Universiti Malaya for an intensive 24-hour engineering sprint at the Faculty of Computer Science & Information Technology (FSKTM).',
      'Teams of 2 to 4 students will prototype practical software or AI-assisted applications addressing campus shuttle routing, energy conservation in residential colleges, and student academic workflows. Industry engineers and FSKTM faculty mentors will hold live technical checkpoints throughout the night.',
    ],
    venueLocationDetail:
      'Block A Auditorium & Collaborative Labs, Faculty of Computer Science & Information Technology (FSKTM), Universiti Malaya',
    organiserDescription:
      'Persatuan Komputer Universiti Malaya (PEKOM) is the official student society of FSKTM, organising flagship hackathons, technical workshops, and industry networking across Pantai Valley.',
    organiserContactEmail: 'pekom@um.edu.my',
    registrationDeadline: '2026-12-04T23:59:00+08:00',
    agenda: [
      {
        time: '14:00 – 15:00',
        title: 'Opening Keynote & Problem Statement Reveal',
        speakerOrNote: 'FSKTM Auditorium · Track briefing and judging rubric',
      },
      {
        time: '15:30 – 21:00',
        title: 'Sprint Phase I & Architecture Mentoring',
        speakerOrNote: 'Technical mentors available at Labs 1–4',
      },
      {
        time: '09:00 – 12:30 (Day 2)',
        title: 'Code Freeze & Preliminary Pitching',
        speakerOrNote: 'Live demo stations before faculty and alumni judges',
      },
      {
        time: '14:30 – 16:00 (Day 2)',
        title: 'Grand Finale Demos & Prize Presentation',
        speakerOrNote: 'Top 6 teams present on the main stage',
      },
    ],
    atAGlance: {
      conciseSummary:
        'A 24-hour team software and AI prototyping hackathon hosted by PEKOM UM at FSKTM, focused on practical smart-campus solutions with mentor checkpoints and live demos.',
      highlights: [
        '24-hour hands-on build sprint with live technical mentoring from FSKTM lecturers and alumni engineers',
        'Focused problem tracks covering campus mobility, sustainability, and student digital services',
        'Live pitch finale with industry judges and official UM student co-curricular merit recognition',
      ],
      whoShouldAttend:
        'UM undergraduate students interested in software engineering, UI/UX design, data science, or rapid product prototyping (teams of 2–4).',
      keyTakeaways: [
        'Bring your own laptop, charger, and valid UM student matriculation card for overnight lab check-in.',
        'All code must be written during the hackathon window; open-source libraries and public APIs are permitted.',
      ],
    },
  },
  evt_02: {
    shortDescription:
      'Flagship cultural gala at Dewan Tunku Canselor celebrating Malaysian heritage music, dance, and theatre.',
    fullDescription: [
      'UM Cultural Night: Harmoni Pantai Valley unites student performers from across Universiti Malaya residential colleges and cultural clubs on the historic stage of Dewan Tunku Canselor.',
      'The evening programme features traditional Malay gamelan, Chinese orchestra ensembles, classical Indian dance, Bornean percussion, and contemporary theatrical storytelling celebrating campus diversity.',
    ],
    venueLocationDetail:
      'Main Hall, Dewan Tunku Canselor (DTC), Lingkungan Budi, Universiti Malaya',
    organiserDescription:
      'UM Cultural Centre & KESUM collaborate to nurture performing arts, heritage ensembles, and inter-college cultural productions across Universiti Malaya.',
    organiserContactEmail: 'kebudayaan@um.edu.my',
    registrationDeadline: '2026-12-05T17:00:00+08:00',
    agenda: [
      {
        time: '19:30 – 20:00',
        title: 'Guest Arrival & Foyer Gamelan Prelude',
        speakerOrNote: 'DTC Main Foyer',
      },
      {
        time: '20:00 – 21:15',
        title: 'Act I: Nusantara & Heritage Ensemble Showcase',
        speakerOrNote: 'Traditional dance, orchestra, and choral performances',
      },
      {
        time: '21:30 – 23:00',
        title: 'Act II: Contemporary Theatre & Finale Medley',
        speakerOrNote: 'Combined residential college showcase',
      },
    ],
    atAGlance: {
      conciseSummary:
        'An evening performing arts showcase at Dewan Tunku Canselor highlighting traditional music, dance, and theatrical collaborations by UM residential colleges.',
      highlights: [
        'Multi-cultural stage performances spanning gamelan, orchestra, classical dance, and contemporary theatre',
        'Hosted at Universiti Malaya’s landmark Dewan Tunku Canselor main auditorium',
        'Free student admission with e-ticket QR verification at the main foyer',
      ],
      whoShouldAttend:
        'All Universiti Malaya students, exchange students, and campus staff looking to experience UM’s flagship performing arts showcase.',
      keyTakeaways: [
        'Doors open at 7:30 PM; seating is allocated on a first-come, first-seated basis.',
        'Smart casual or traditional attire is encouraged for the evening gala.',
      ],
    },
  },
  evt_03: {
    shortDescription:
      'Personalised CV clinics, mock technical interviews, and graduate hiring booths at Kompleks Perdanasiswa.',
    fullDescription: [
      'Tech & Graduate Career Clinic 2026 connects final-year students and internship seekers directly with engineering managers, data leads, and campus recruiters from leading Malaysian employers.',
      'Attendees can book 15-minute one-on-one CV reviews, practise behavioural and technical interview scenarios, and learn how graduate trainee programmes evaluate student portfolios.',
    ],
    venueLocationDetail:
      'Auditorium & Exhibition Concourse, Kompleks Perdanasiswa (KPS), Universiti Malaya',
    organiserDescription:
      'UM Career & Counselling Centre supports student career readiness through employer clinics, internship fairs, and alumni mentorship programmes.',
    organiserContactEmail: 'career@um.edu.my',
    registrationDeadline: '2026-12-07T18:00:00+08:00',
    agenda: [
      {
        time: '10:00 – 12:00',
        title: 'Morning CV & Portfolio Review Clinic',
        speakerOrNote: 'Booths 1–10 · Bring printed or digital CV',
      },
      {
        time: '13:30 – 15:00',
        title: 'Panel: What Hiring Managers Look for in Junior Engineers & Analysts',
        speakerOrNote: 'KPS Main Auditorium',
      },
      {
        time: '15:00 – 16:30',
        title: 'Mock Technical & Behavioural Interview Rotations',
        speakerOrNote: '15-minute feedback sessions with industry leads',
      },
    ],
    atAGlance: {
      conciseSummary:
        'A full-day career preparation clinic at Kompleks Perdanasiswa offering 1-on-1 CV critiques, mock interviews, and direct networking with tech recruiters.',
      highlights: [
        'Direct 15-minute CV and GitHub/portfolio feedback from hiring managers',
        'Structured mock interviews for software, data analytics, and graduate trainee roles',
        'Insights into 2027 internship and graduate intake timelines',
      ],
      whoShouldAttend:
        'Year 2, Year 3, and final-year UM students preparing for industrial training (LI) or full-time graduate applications.',
      keyTakeaways: [
        'Bring a PDF copy of your latest resume on your laptop or tablet for live annotations.',
        'Business casual attire is recommended for mock interview booths.',
      ],
    },
  },
  evt_04: {
    shortDescription:
      'Practical weekend bootcamp on Python data pipelines, visual analytics, and reproducible notebooks.',
    fullDescription: [
      'Applied AI & Data Analytics Bootcamp is a full-day hands-on workshop designed to help undergraduates move from raw CSV datasets to clean, reproducible analytical insights.',
      'Participants will work through guided Python exercises covering data cleaning, exploratory visual storytelling, baseline predictive modelling, and clear documentation practices.',
    ],
    venueLocationDetail:
      'Digital Scholarship & Training Lab, Level 2, UM Main Library, Universiti Malaya',
    organiserDescription:
      'UM Data Science Club fosters applied statistics, machine learning, and data engineering literacy through peer-led workshops and open campus datathons.',
    organiserContactEmail: 'datascienceclub@um.edu.my',
    registrationDeadline: '2026-12-06T20:00:00+08:00',
    agenda: [
      {
        time: '09:30 – 12:00',
        title: 'Module 1: Tidy Data Pipelines & Exploratory Analytics in Python',
        speakerOrNote: 'Pandas, data validation, and missing-value diagnostics',
      },
      {
        time: '13:30 – 15:30',
        title: 'Module 2: Visual Encoding & Decision-Ready Charts',
        speakerOrNote: 'Designing clear analytical narratives',
      },
      {
        time: '15:45 – 17:00',
        title: 'Module 3: Mini Case Challenge & Notebook Walkthrough',
        speakerOrNote: 'Guided campus dataset exercise',
      },
    ],
    atAGlance: {
      conciseSummary:
        'An intensive hands-on Python analytics bootcamp at UM Main Library covering data wrangling, visual storytelling, and reproducible workflows.',
      highlights: [
        'Step-by-step guided coding notebooks using real-world Malaysian public datasets',
        'Small-group facilitation in the UM Main Library training lab',
        'Certificate of completion provided to participants who finish the afternoon case challenge',
      ],
      whoShouldAttend:
        'Undergraduates from any faculty with basic programming familiarity looking to strengthen practical data analysis skills.',
      keyTakeaways: [
        'Ensure Python 3 or Google Colab access is ready on your laptop prior to arrival.',
        'Starter notebooks and sample datasets will be shared at check-in.',
      ],
    },
  },
  evt_05: {
    shortDescription:
      'Inter-faculty sustainability dialogue on Rimba Ilmu conservation and low-carbon campus initiatives.',
    fullDescription: [
      'Green Campus & Low-Carbon Valley Forum brings together environmental researchers, UM Living Labs coordinators, and student sustainability advocates at the Faculty of Science.',
      'Sessions explore urban tropical biodiversity around Rimba Ilmu, campus waste-auditing pilots, and actionable ways student societies can reduce single-use waste during campus events.',
    ],
    venueLocationDetail:
      'Dewan Kuliah A, Faculty of Science, Lingkungan Budi, Universiti Malaya',
    organiserDescription:
      'UM Sustainability & Living Labs coordinates campus-wide ecological stewardship, carbon reduction research, and student sustainability grants.',
    organiserContactEmail: 'sustainability@um.edu.my',
    atAGlance: {
      conciseSummary:
        'An inter-faculty forum at the Faculty of Science examining campus biodiversity stewardship, low-carbon pilots, and student-led zero-waste initiatives.',
      highlights: [
        'Case presentations from UM Living Labs and Rimba Ilmu botanical researchers',
        'Open Q&A on student sustainability project funding for the 2026/2027 academic session',
        'Practical checklist for low-waste student society events',
      ],
      whoShouldAttend:
        'Students, researchers, and society committee members interested in environmental science, policy, or sustainable campus operations.',
      keyTakeaways: [
        'Session runs from 10:00 AM to 1:00 PM at Dewan Kuliah A, Faculty of Science.',
        'No prior technical background required; open to all faculties.',
      ],
    },
  },
  evt_06: {
    shortDescription:
      'SUKMUM inter-college track relays, 5-a-side futsal, and badminton qualifiers at UM Arena.',
    fullDescription: [
      'UM Inter-College Athletics & Futsal Championship kicks off the SUKMUM preliminary fixtures, uniting student athletes and supporters from all 12 residential colleges at UM Arena.',
      'Cheer on your residential college across morning track heats, afternoon 5-a-side futsal knockouts, and indoor badminton qualifiers.',
    ],
    venueLocationDetail:
      'Main Stadium & Indoor Court Complex, UM Arena, Universiti Malaya',
    organiserDescription:
      'UM Sports Centre & Majlis Sukan Kolej oversee inter-college tournaments, campus sports facilities, and university varsity athletics.',
    organiserContactEmail: 'sports@um.edu.my',
    agenda: [
      {
        time: '08:00 – 11:30',
        title: 'Track Heats & 4×100m Inter-College Relays',
        speakerOrNote: 'UM Arena Outdoor Track',
      },
      {
        time: '13:00 – 16:00',
        title: '5-a-Side Futsal & Badminton Group Qualifiers',
        speakerOrNote: 'Indoor Courts 1–4',
      },
      {
        time: '16:30 – 18:00',
        title: 'Quarter-Final Deciders & Daily Standings Announcement',
        speakerOrNote: 'Main Arena Concourse',
      },
    ],
    atAGlance: {
      conciseSummary:
        'Full-day SUKMUM inter-college preliminary matches featuring track relays, futsal, and badminton qualifiers across UM Arena.',
      highlights: [
        'All 12 Universiti Malaya residential colleges competing for SUKMUM qualification points',
        'Full-day schedule spanning outdoor track events and indoor court fixtures',
        'Spectator entry open to all registered UM students',
      ],
      whoShouldAttend:
        'Residential college athletes, sports committee volunteers, and UM students cheering for their college.',
      keyTakeaways: [
        'Spectator check-in opens at 7:45 AM at UM Arena Gate B.',
        'Bring hydration and wear comfortable sportswear if attending outdoor track sessions.',
      ],
    },
  },
  evt_07: {
    shortDescription:
      'Live student founder pitches to alumni angel mentors and university innovation grant reviewers.',
    fullDescription: [
      'UM Startup Pitch & Student Venture Day showcases early-stage student ventures built across Universiti Malaya faculties.',
      'Shortlisted student teams deliver 5-minute live prototype pitches followed by constructive feedback from alumni founders, venture mentors, and UM innovation grant evaluators.',
    ],
    venueLocationDetail:
      'The Cube Innovation Space, FSKTM, Universiti Malaya',
    organiserDescription:
      'UM Entrepreneurship Club (UMEC) empowers student founders through venture clinics, prototype validation sprints, and alumni founder fireside chats.',
    organiserContactEmail: 'umec@um.edu.my',
    registrationDeadline: '2026-12-13T18:00:00+08:00',
    atAGlance: {
      conciseSummary:
        'An afternoon venture showcase at FSKTM where student teams pitch early prototypes to alumni founders and campus innovation mentors.',
      highlights: [
        'Live 5-minute product demos and candid Q&A from Malaysian startup founders',
        'Overview of university seed validation grants and incubation support',
        'Open networking mixer for students seeking technical or business co-founders',
      ],
      whoShouldAttend:
        'Aspiring student founders, product builders, and undergraduates curious about early-stage entrepreneurship.',
      keyTakeaways: [
        'Audience seats are open to all UM students interested in observing pitches and networking.',
        'Check-in begins 20 minutes before the 2:00 PM opening pitch.',
      ],
    },
  },
  evt_08: {
    shortDescription:
      'Scenic 5KM twilight campus run looping around Lingkaran Budi and Tasek Varsiti.',
    fullDescription: [
      'Varsity Lake Twilight 5KM Fun Run takes runners along a scenic sunset route circling Tasek Varsiti, Dewan Tunku Canselor, and Lingkungan Budi.',
      'Designed for runners of all paces, the event features pacers, hydration checkpoints, and finisher medals at the UM Arena finish arch.',
    ],
    venueLocationDetail:
      'Start & Finish Arch, UM Arena Forecourt, Universiti Malaya',
    organiserDescription:
      'UM Runners Club organises weekly campus tempo runs, endurance conditioning clinics, and annual Universiti Malaya road races.',
    organiserContactEmail: 'runners@um.edu.my',
    atAGlance: {
      conciseSummary:
        'A popular 5KM sunset campus fun run starting at UM Arena and looping around Tasek Varsiti with finisher medals and hydration stations.',
      highlights: [
        'Scenic 5KM closed-loop campus route passing Tasek Varsiti at dusk',
        'Dedicated pace groups for first-time 5KM runners and seasoned joggers',
        'All 250 participant slots have been filled for this edition',
      ],
      whoShouldAttend:
        'Registered UM runners and fitness enthusiasts; general registration has reached full capacity.',
      keyTakeaways: [
        'Registration is currently full (250/250 slots taken).',
        'Registered participants should collect race bibs at UM Arena 45 minutes before flag-off.',
      ],
    },
  },
  evt_09: {
    shortDescription:
      'Timed team algorithmic programming contest covering graphs, dynamic programming, and optimization.',
    fullDescription: [
      'National University Algorithm & Competitive Coding Cup challenges student teams to solve algorithmic problems under a 5-hour competitive scoreboard format.',
      'Problems span graph algorithms, dynamic programming, combinatorics, and systems optimization, supporting Java, C++, and Python submissions.',
    ],
    venueLocationDetail:
      'Microcomputer Labs 1–3, FSKTM, Universiti Malaya',
    organiserDescription:
      'UM Competitive Programming Society trains students for ICPC regional contests and algorithmic problem-solving competitions.',
    organiserContactEmail: 'icpc@um.edu.my',
    registrationDeadline: '2026-12-18T23:59:00+08:00',
    agenda: [
      {
        time: '09:00 – 10:00',
        title: 'Environment Setup & Practice Warm-Up Round',
        speakerOrNote: 'Judge system verification in Java, C++, and Python',
      },
      {
        time: '10:30 – 15:30',
        title: '5-Hour Main Algorithmic Contest',
        speakerOrNote: 'Live scoreboard frozen during the final hour',
      },
      {
        time: '15:45 – 17:00',
        title: 'Editorial Walkthrough & Award Ceremony',
        speakerOrNote: 'Problem setters explain optimal solutions',
      },
    ],
    atAGlance: {
      conciseSummary:
        'A 5-hour timed algorithmic coding competition at FSKTM supporting Java, C++, and Python with post-contest editorial walkthroughs.',
      highlights: [
        'ICPC-style algorithmic problem set crafted by UM competitive programming alumni',
        'Full support for Java, C++, and Python in isolated lab environments',
        'Post-contest solution editorial session to break down key algorithmic techniques',
      ],
      whoShouldAttend:
        'Students who enjoy data structures, algorithms, discrete mathematics, and competitive coding.',
      keyTakeaways: [
        'Lab workstations are provided; printed reference notes are permitted according to contest rules.',
        'Arrive by 9:00 AM sharp for judge account credentials.',
      ],
    },
  },
  evt_10: {
    shortDescription:
      'Student-led STEM & coding outreach mentoring secondary school students from Pantai Dalam.',
    fullDescription: [
      'Pantai Dalam Community Literacy & STEM Outreach pairs Universiti Malaya student volunteers with local secondary school learners for an interactive Saturday morning workshop.',
      'Volunteers guide small groups through hands-on science demonstrations, block-to-text coding puzzles, and study-skills mentoring.',
    ],
    venueLocationDetail:
      'Multipurpose Hall, Kompleks Perdanasiswa, Universiti Malaya',
    organiserDescription:
      'UM Community Engagement Secretariat coordinates university-community service learning and educational outreach initiatives around Pantai Dalam and Kuala Lumpur.',
    organiserContactEmail: 'community@um.edu.my',
    registrationDeadline: '2026-12-10T17:00:00+08:00',
    atAGlance: {
      conciseSummary:
        'A half-day community volunteering session at Kompleks Perdanasiswa mentoring Pantai Dalam secondary students in STEM and basic coding.',
      highlights: [
        'Small-group peer mentoring with guided STEM activity kits prepared by organisers',
        'Counts toward student community engagement and volunteer service hours',
        'Brief facilitator orientation conducted 30 minutes prior to student arrival',
      ],
      whoShouldAttend:
        'UM undergraduates passionate about education equity, STEM outreach, and community volunteering.',
      keyTakeaways: [
        'No advanced teaching experience required; facilitator guides are provided.',
        'Volunteers should report at 8:30 AM for briefing and group assignment.',
      ],
    },
  },
  evt_11: {
    shortDescription:
      'Practical seminar on academic literature synthesis, citation workflows, and LaTeX paper formatting.',
    fullDescription: [
      'Academic Research Methodology & LaTeX Clinic equips final-year project (FYP) students and postgraduate researchers with structured workflows for writing clear, publication-grade technical papers.',
      'Topics include systematic literature mapping, BibTeX citation hygiene, vector figure preparation, and formatting IEEE/ACM conference manuscripts in LaTeX.',
    ],
    venueLocationDetail:
      'Postgraduate Research Auditorium, UM Main Library, Universiti Malaya',
    organiserDescription:
      'UM Library Research Support Unit provides scholarly communication workshops, bibliographic tools training, and thesis formatting clinics.',
    organiserContactEmail: 'libraryresearch@um.edu.my',
    atAGlance: {
      conciseSummary:
        'A hands-on research writing clinic at UM Main Library covering literature synthesis, BibTeX citations, and IEEE/ACM paper formatting in LaTeX.',
      highlights: [
        'Ready-to-use IEEE and ACM LaTeX templates configured for Overleaf or local editors',
        'Best practices for reproducible tables, vector plots, and citation management',
        'Live Q&A with UM Library research support librarians',
      ],
      whoShouldAttend:
        'Final-year undergraduates working on their FYP dissertation and postgraduate researchers preparing conference manuscripts.',
      keyTakeaways: [
        'Bring a laptop with Overleaf or a local TeX distribution if you wish to follow along live.',
        'Session runs from 2:30 PM to 5:00 PM at UM Main Library.',
      ],
    },
  },
  evt_12: {
    shortDescription:
      'Casual afternoon coffee mixer connecting international exchange students with UM ambassadors.',
    fullDescription: [
      'International & Exchange Student Coffee Social offers a welcoming space for incoming exchange students and local Universiti Malaya students to connect over Malaysian specialty coffee and board games.',
      'Meet student buddies, swap campus food recommendations around Pantai Valley, and learn about upcoming cultural excursions.',
    ],
    venueLocationDetail:
      'Student Lounge & Courtyard, Kompleks Perdanasiswa, Universiti Malaya',
    organiserDescription:
      'UM Buddy & International Student Society fosters cross-cultural friendships and peer support for international and mobility students at Universiti Malaya.',
    organiserContactEmail: 'umbuddy@um.edu.my',
    atAGlance: {
      conciseSummary:
        'An informal afternoon mixer at Kompleks Perdanasiswa bringing together exchange students and UM student buddies over local coffee and games.',
      highlights: [
        'Relaxed social setting ideal for meeting mobility students from partner universities',
        'Complimentary local kopi and light refreshments while supplies last',
        'Sign-up corner for upcoming weekend cultural trips around Kuala Lumpur',
      ],
      whoShouldAttend:
        'International students, inbound exchange students, and local UM students interested in cross-cultural exchange.',
      keyTakeaways: [
        'Drop-in friendly between 4:00 PM and 7:00 PM at Kompleks Perdanasiswa.',
        'Pre-registration helps organisers prepare adequate refreshments.',
      ],
    },
  },
  evt_13: {
    shortDescription:
      'Evening student acoustic showcase at Kompleks Perdanasiswa (currently cancelled due to maintenance).',
    fullDescription: [
      'Outdoor Acoustic Courtyard Session was planned as an intimate evening showcase of student singer-songwriters and acoustic duos at the Kompleks Perdanasiswa amphitheatre.',
      'Please note that this session has been cancelled by the organiser due to scheduled electrical maintenance at the courtyard stage. A rescheduled date will be announced separately.',
    ],
    venueLocationDetail:
      'Open Amphitheatre, Kompleks Perdanasiswa, Universiti Malaya',
    organiserDescription:
      'UM Acoustic & Indie Collective curates stripped-back campus music nights and songwriting circles for Universiti Malaya student musicians.',
    organiserContactEmail: 'acoustic@um.edu.my',
    atAGlance: {
      conciseSummary:
        'This outdoor student acoustic showcase at Kompleks Perdanasiswa has been cancelled due to scheduled venue electrical maintenance.',
      highlights: [
        'Event status is officially marked as Cancelled by the organising collective',
        'Registration is disabled while venue maintenance is underway',
        'Follow UM Acoustic & Indie Collective updates on Discover for future rescheduled dates',
      ],
      whoShouldAttend:
        'Previously interested student music fans and performers; no attendance is required as the session will not take place.',
      keyTakeaways: [
        'Do not travel to the amphitheatre for this date as the event has been cancelled.',
        'Explore other upcoming Arts & Culture events in the Related Events section below.',
      ],
    },
  },
  evt_14: {
    shortDescription:
      'Hands-on ESP32 microcontroller and MQTT environmental telemetry workshop at Faculty of Engineering.',
    fullDescription: [
      'Embedded IoT & Sensor Prototyping Workshop guides participants through wiring, flashing, and streaming live environmental telemetry from ESP32 microcontrollers.',
      'Working in pairs at the Faculty of Engineering innovation lab, attendees will calibrate temperature and air-quality sensors and visualize live packets on an MQTT dashboard.',
    ],
    venueLocationDetail:
      'Embedded Systems & Innovation Lab, Faculty of Engineering, Universiti Malaya',
    organiserDescription:
      'IEEE UM Student Branch organises hands-on hardware workshops, robotics clinics, and engineering talks for Universiti Malaya students.',
    organiserContactEmail: 'ieee@um.edu.my',
    registrationDeadline: '2027-01-07T23:59:00+08:00',
    agenda: [
      {
        time: '09:30 – 11:30',
        title: 'ESP32 Pinout Architecture & Sensor Wiring',
        speakerOrNote: 'Hardware kits provided per pair',
      },
      {
        time: '13:00 – 15:00',
        title: 'MQTT Telemetry Publishing & Payload Formatting',
        speakerOrNote: 'Streaming live readings to cloud broker',
      },
      {
        time: '15:15 – 16:30',
        title: 'Live Dashboard Integration & Calibration Test',
        speakerOrNote: 'End-to-end sensor verification',
      },
    ],
    atAGlance: {
      conciseSummary:
        'A full-day hardware prototyping workshop at the Faculty of Engineering where participants build ESP32 sensor nodes with live MQTT dashboards.',
      highlights: [
        'ESP32 development boards, breadboards, and environmental sensors supplied during the lab',
        'End-to-end coverage from physical wiring to live MQTT telemetry visualization',
        'Guided by senior IEEE UM Student Branch hardware mentors',
      ],
      whoShouldAttend:
        'Engineering and computer science undergraduates interested in embedded systems, IoT sensors, and hardware-software integration.',
      keyTakeaways: [
        'Bring a laptop with a USB-C / Micro-USB data cable for flashing firmware.',
        'Hardware kits are loaned for in-lab use during the workshop.',
      ],
    },
  },
};
