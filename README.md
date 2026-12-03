# Social-Event
# UM EventHub

**Discover. Participate. Connect.**

UM EventHub is a university event-discovery and management platform designed for the Universiti Malaya (UM) community. It aims to centralise event information that is currently scattered across social media accounts, WhatsApp groups and other communication channels.

The platform allows students to discover events, receive personalised recommendations, register for activities and manage their registrations. Approved organisers can submit and manage events, while administrators oversee organiser applications and platform activities.

## Project Objectives

- Centralise information about events and activities happening at UM.
- Improve students' access to university events and opportunities.
- Provide personalised event recommendations based on students' interests and previous interactions.
- Simplify event registration and management.
- Provide organisers with a platform to promote and manage their events.
- Use AI to improve event discovery and support administrative processes.

## Key Features

### 1. Discover UM Events

A centralised Discover page where students can:
- Browse upcoming events and activities.
- Search and filter events by category, date and other criteria.
- Explore popular and recently added events.
- View detailed event information.

### 2. AI-Powered Personalised Recommendations

Personalised recommendations are integrated into the Discover page.

The system analyses students' previous interactions, including:
- Event registrations.
- Favourited events.
- Event viewing activity.
- Previous searches.

Based on these interactions, AI helps identify relevant events from existing published event records and provides recommendations with explanations.

### 3. AI Event Summariser

Students can request an AI-generated summary of an event's description.

The summary highlights important information such as:
- Event purpose and activities.
- Date, time and venue.
- Intended participants.
- Registration information.

### 4. Event Registration and Management

Students can:
- Register for available events.
- View their registrations.
- Manage or cancel registrations where permitted.
- Save events to favourites.

The system validates registration requests to prevent duplicate registrations and enforce capacity and deadline rules.

### 5. Organiser Application and AI-Assisted Assessment

All users share one registration and login system. Every new account starts with normal user permissions.

Users can apply to become organisers. Applications are reviewed by administrators, with AI assisting by identifying missing information, inconsistencies and areas requiring further verification.

AI provides an assessment but does not make the final approval decision. Administrators retain responsibility for approving or rejecting applications.

### 6. Organiser Dashboard

Approved organisers retain normal user functions and gain additional capabilities:
- Submit new events.
- Manage their own submitted events.
- Edit event information.
- Track event status.
- View registrations for their events.

### 7. Administrator Dashboard

Administrators can:
- Review organiser applications.
- Examine AI-generated application assessments.
- Approve or reject applications.
- Manage user accounts and organiser permissions.
- Oversee platform activities.

## User Roles

| Role | Description |
|---|---|
| Visitor | Browse publicly available events. |
| Normal User / Student | Discover events, register, manage favourites and apply to become an organiser. |
| Approved Organiser | Access all normal user functions and additional event management features. |
| Administrator | Manage organiser applications, user permissions and platform activities. |

### Organiser Application Status

- `NONE` – No application submitted.
- `PENDING` – Application awaiting administrator review.
- `APPROVED` – Organiser permissions granted.
- `REJECTED` – Application not approved; normal user permissions remain.

## Proposed System Architecture

UM EventHub follows a frontend-backend architecture.

**Frontend**
- Provides the website interface.
- Displays event information, dashboards and user interactions.
- Communicates with the Java backend through HTTP/API requests.

**Java Backend**
- Handles authentication and authorisation.
- Processes event submissions and registrations.
- Enforces application business rules.
- Manages user roles and permissions.
- Handles AI service communication.
- Performs file reading and writing.

**AI Integration**
- Generates event summaries.
- Supports personalised event recommendations.
- Assists administrators in reviewing organiser applications.

**Data Storage**
- Uses text files for persistent data.
- Loads stored information when the application starts.
- Saves changes to maintain data after application restarts.

## Technology Stack

| Component | Technology |
|---|---|
| Backend | Java |
| Frontend | HTML, CSS and JavaScript / React (to be finalised) |
| Communication | HTTP / API |
| AI Integration | External AI service accessed through Java |
| Data Storage | Text files |

## Project Scope

The project focuses on improving event discovery and participation within the Universiti Malaya community.

The planned scope includes:
- Event discovery and search.
- AI-powered personalised recommendations.
- AI event summarisation.
- Event registration and management.
- Shared user accounts and role-based permissions.
- Organiser applications and AI-assisted assessment.
- Organiser and administrator dashboards.
- Persistent text-file data storage.

Additional features may be considered depending on development time and project requirements.

## Academic Project Information

- **Institution:** Universiti Malaya
- **Course:** Fundamentals of Programming (FOP)
- **Project Name:** UM EventHub
- **Selected Track:** Track 7 – Community & Social Impact
- **Backend Language:** Java

**Project Status:** In Development

This repository contains the source code and documentation for the UM EventHub group project.

---

**UM EventHub — Bringing UM events and opportunities together in one place.**
