package com.happenu.storage;

import com.happenu.manager.EventManager;
import com.happenu.manager.FavouriteManager;
import com.happenu.manager.InteractionManager;
import com.happenu.manager.OrganiserApplicationManager;
import com.happenu.manager.RegistrationManager;
import com.happenu.manager.UserManager;
import com.happenu.model.AdminUser;
import com.happenu.model.Event;
import com.happenu.model.OrganiserApplication;
import com.happenu.model.StudentUser;
import com.happenu.model.User;
import com.happenu.model.UserInteraction;
import com.happenu.model.VerifiedOrganiserUser;
import com.happenu.util.SecurityUtil;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;

/**
 * Seeds realistic Universiti Malaya (UM) starter data on first launch when
 * no users.txt exists yet. Includes all demo accounts shown on the React
 * LoginPage (password: Password123!) plus HappenU Stage-2 community accounts.
 */
public class SeedDataLoader {
    private static final DateTimeFormatter ISO_FMT = DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm:ss");

    public static void seedIfEmpty(UserManager userManager, EventManager eventManager,
                                   RegistrationManager regManager, FavouriteManager favManager,
                                   OrganiserApplicationManager appManager,
                                   InteractionManager interactionManager) {
        String now = LocalDateTime.now().format(ISO_FMT);
        LocalDate today = LocalDate.now();

        // 1. Seed Users (Frontend Demo Accounts + UM Community Accounts)
        AdminUser adminHep = new AdminUser(
                "U0001", "Dr. Amirah Admin (HEP)", "admin.hep@um.edu.my",
                SecurityUtil.hashPassword("Password123!"),
                "Student Affairs Division (HEP)", "Technology,Community", true, now
        );
        VerifiedOrganiserUser pekomSiswa = new VerifiedOrganiserUser(
                "U0002", "PEKOM UM Events Desk", "pekom@siswa.um.edu.my",
                SecurityUtil.hashPassword("Password123!"),
                "Faculty of Computer Science & Information Technology (FSKTM)",
                "Technology,Career,Academic", true, now,
                "PEKOM - UM Computer Science Society", "UM-CERT-0001", now
        );
        StudentUser kangwei = new StudentUser(
                "U0003", "Ho Kang Wei", "kangwei@siswa.um.edu.my",
                SecurityUtil.hashPassword("Password123!"),
                "Faculty of Computer Science & Information Technology (FSKTM)",
                "Technology,Academic,Volunteering", User.APP_STATUS_NONE, true, now
        );
        AdminUser adminAlt = new AdminUser(
                "U0004", "HappenU Admin", "admin@happenu.um.edu.my",
                SecurityUtil.hashPassword("Admin123!"),
                "FSKTM Administration", "Technology,Community", true, now
        );
        VerifiedOrganiserUser pekomAlt = new VerifiedOrganiserUser(
                "U0005", "PEKOM Tech Committee", "pekom@um.edu.my",
                SecurityUtil.hashPassword("Pekom123!"),
                "Faculty of Computer Science & Information Technology (FSKTM)",
                "Technology,Career,Academic", true, now,
                "PEKOM - UM Computer Science Society", "UM-CERT-0002", now
        );
        VerifiedOrganiserUser umCare = new VerifiedOrganiserUser(
                "U0006", "UM Community Care Lead", "volunteer@um.edu.my",
                SecurityUtil.hashPassword("Volunteer123!"),
                "Student Affairs Division (HEP)",
                "Volunteering,Community,Cultural", true, now,
                "UM Community Care & Volunteering Society", "UM-CERT-0003", now
        );
        StudentUser kasun = new StudentUser(
                "U0007", "Kasun Liew", "kasun@siswa.um.edu.my",
                SecurityUtil.hashPassword("Student123!"),
                "Faculty of Computer Science & Information Technology (FSKTM)",
                "Technology,AI,Volunteering,Career", User.APP_STATUS_NONE, true, now
        );
        StudentUser aisyah = new StudentUser(
                "U0008", "Nur Aisyah Rahman", "aisyah@siswa.um.edu.my",
                SecurityUtil.hashPassword("Student123!"),
                "Faculty of Arts and Social Sciences",
                "Community,Cultural,Academic,Sports", User.APP_STATUS_PENDING, true, now
        );

        userManager.addLoadedUser(adminHep);
        userManager.addLoadedUser(pekomSiswa);
        userManager.addLoadedUser(kangwei);
        userManager.addLoadedUser(adminAlt);
        userManager.addLoadedUser(pekomAlt);
        userManager.addLoadedUser(umCare);
        userManager.addLoadedUser(kasun);
        userManager.addLoadedUser(aisyah);

        // 2. Seed Events (3 Verified OFFICIAL flagship events + 3 Open COMMUNITY student posts)
        String d1 = today.plusDays(5).toString();
        String d2 = today.plusDays(8).toString();
        String d3 = today.plusDays(12).toString();
        String d4 = today.plusDays(4).toString();
        String d5 = today.plusDays(6).toString();
        String d6 = today.plusDays(9).toString();

        Event e1 = new Event(
                "E0001",
                "UM AI & Sovereign LLM Builders Bootcamp 2026",
                "Hands-on full-day technical bootcamp organized by PEKOM in collaboration with UM AI researchers. Learn prompt engineering, Retrieval-Augmented Generation (RAG), and how to build practical campus tools with Malaysia's ILMU API. Bring your laptop; refreshments and e-certificates are provided to all registered participants.",
                "Technology", "WORKSHOP", Event.TIER_OFFICIAL,
                d1, "09:00", "16:30", "FSKTM",
                "All UM undergraduates and postgraduates interested in AI & software engineering",
                today.plusDays(4).toString(),
                "Free entry for UM students. Register via HappenU before seats fill up.",
                120, 0, 48,
                pekomSiswa.getId(), pekomSiswa.getFullName(), true, pekomSiswa.getOrganisationName(),
                VerifiedOrganiserUser.VERIFIED_PRIORITY_BOOST, Event.STATUS_PUBLISHED, now, now
        );

        Event e2 = new Event(
                "E0002",
                "Klang Valley Food Rescue & Community Kitchen Drive",
                "Join UM Community Care to collect surplus fresh produce from local partners, prepare nutritious meals, and distribute food packs to B40 families around Pantai Dalam and Kerinchi. Directly contributes to SDG 11 (Sustainable Communities) and SDG 10 (Reduced Inequalities). Transport from Perdanasiswa and volunteer hours verification letters provided.",
                "Volunteering", "VOLUNTEERING", Event.TIER_OFFICIAL,
                d2, "08:00", "13:00", "Kompleks Perdanasiswa",
                "All UM students & staff passionate about community impact",
                today.plusDays(6).toString(),
                "No prior experience needed. Wear comfortable shoes and covered attire.",
                80, 0, 35,
                umCare.getId(), umCare.getFullName(), true, umCare.getOrganisationName(),
                VerifiedOrganiserUser.VERIFIED_PRIORITY_BOOST, Event.STATUS_PUBLISHED, now, now
        );

        Event e3 = new Event(
                "E0003",
                "UM Tech Career Fair & Internship Resume Clinic",
                "Connect directly with 25+ engineering, data science, and business analytics recruiters at Dewan Tunku Canselor. Features live 1-on-1 resume reviews, mock technical interviews, and panel Q&A with UM alumni working as ML engineers and product analysts.",
                "Career", "SHARING", Event.TIER_OFFICIAL,
                d3, "10:00", "17:00", "Dewan Tunku Canselor",
                "Year 1 to Final Year students across all faculties",
                today.plusDays(11).toString(),
                "Bring 3 printed copies or PDF of your resume for the express review booth.",
                300, 0, 62,
                pekomSiswa.getId(), pekomSiswa.getFullName(), true, pekomSiswa.getOrganisationName(),
                VerifiedOrganiserUser.VERIFIED_PRIORITY_BOOST, Event.STATUS_PUBLISHED, now, now
        );

        Event e4 = new Event(
                "E0004",
                "Recruiting 2 Frontend Builders for UM Social Impact Hackathon",
                "Open student recruitment post! Our Year 1 CS team is building a campus accessibility web app and needs 2 teammates comfortable with HTML/CSS/JS or React/Figma. Beginners who are eager to learn are super welcome — we meet twice a week to build together.",
                "Technology", "RECRUITMENT", Event.TIER_COMMUNITY,
                d4, "19:30", "21:30", "FSKTM",
                "UM students looking for a hackathon team",
                today.plusDays(3).toString(),
                "Register here with a short note on what you'd like to contribute.",
                6, 0, 19,
                kasun.getId(), kasun.getFullName(), false, "",
                0, Event.STATUS_PUBLISHED, now, now
        );

        Event e5 = new Event(
                "E0005",
                "Peer Study Circle: Discrete Maths & Programming Clinic (Seeking Helpers)",
                "Student-led study sharing session ahead of final exams. Looking for seniors or peers willing to help explain logic proofs and Java arrays, plus juniors who want to practice past-year questions together in a friendly group.",
                "Academic", "SEEKING_HELP", Event.TIER_COMMUNITY,
                d5, "15:00", "17:30", "UM Main Library",
                "Year 1 FSKTM students and volunteer peer tutors",
                today.plusDays(5).toString(),
                "Open to all — bring your lecture slides and questions.",
                20, 0, 24,
                aisyah.getId(), aisyah.getFullName(), false, "",
                0, Event.STATUS_PUBLISHED, now, now
        );

        Event e6 = new Event(
                "E0006",
                "Cross-Faculty Sunset Badminton & Social Mixer",
                "Casual community badminton night to meet friends from other faculties and residential colleges (KK1-KK12). Shuttlecocks shared equally among players; extra rackets available if you need to borrow one.",
                "Sports", "SOCIAL", Event.TIER_COMMUNITY,
                d6, "18:00", "20:00", "UM Arena",
                "All skill levels welcome",
                today.plusDays(8).toString(),
                "RM3 court split collected on site. Just register to lock your slot.",
                16, 0, 29,
                aisyah.getId(), aisyah.getFullName(), false, "",
                0, Event.STATUS_PUBLISHED, now, now
        );

        eventManager.addLoadedEvent(e1);
        eventManager.addLoadedEvent(e2);
        eventManager.addLoadedEvent(e3);
        eventManager.addLoadedEvent(e4);
        eventManager.addLoadedEvent(e5);
        eventManager.addLoadedEvent(e6);

        // 3. Seed starter favourites & interactions for demo students
        favManager.addFavourite(kasun.getId(), e2.getId());
        favManager.addFavourite(kangwei.getId(), e1.getId());
        interactionManager.record(kasun.getId(), UserInteraction.TYPE_VIEW, e1.getId(), e1.getCategory(), e1.getTitle());
        interactionManager.record(kasun.getId(), UserInteraction.TYPE_FAVOURITE, e2.getId(), e2.getCategory(), e2.getTitle());
        interactionManager.record(kasun.getId(), UserInteraction.TYPE_SEARCH, "", "Technology", "hackathon AI");
        interactionManager.record(kangwei.getId(), UserInteraction.TYPE_FAVOURITE, e1.getId(), e1.getCategory(), e1.getTitle());

        // 4. Seed one PENDING Verified Organiser certification application for Admin Dashboard demo
        OrganiserApplication pendingApp = new OrganiserApplication(
                "A0001", aisyah.getId(), aisyah.getFullName(),
                "UM Debate & Public Speaking Union",
                "Vice President (Events & Outreach)",
                "HEPA-UM-CLUB-2026-047",
                "Successfully hosted UM Intervarsity Debate 2025 (240 participants) and 4 cross-faculty public speaking workshops.",
                "https://instagram.com/umdebateunion",
                "Applying for Verified Organiser certification so students can easily recognize our official university-level tournaments and workshops with verified authority.",
                OrganiserApplication.STATUS_PENDING, "", "", now, "", ""
        );
        appManager.addLoadedApplication(pendingApp);

        regManager.syncCountsWithEvents(eventManager);
    }
}
