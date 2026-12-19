# 0007 — Version 1 is a personal assistant; social features in Version 2

**Status:** Accepted
**Date:** 2026-12-19
**Deciders:** Project founder

## Context

Several Phase 1 ideas had a social/public side: crowdsourcing seniors' exam schedules per college and course, and letting classmates join a shared class timetable. These need a college/course directory, moderation, and public data, which is a lot of extra work and risk for a first release.

The founder's view: students already have their seniors' and classmates' phone numbers and WhatsApp. They can share schedules and routines with each other personally; the app doesn't need to do that part in the first version.

## Options considered

### Option A — Build sharing/community features into Version 1
- Pros: better prediction accuracy from shared data; faster setup for classmates; network effects.
- Cons: needs college/course directory, moderation, abuse handling, privacy controls for shared data; slows the first release.

### Option B — Personal assistant first, social later (chosen)
- Pros: faster, simpler first release; every student's data is private to them; no moderation needed; the core value (my attendance, my trip home) works for one student alone.
- Cons: each student uploads their own copy of schedules; predictions rely on what that one student has.

## Decision

**Version 1 is a personal assistant.** Every piece of data belongs to one student and is visible only to them. Students exchange schedules, routines and photos **outside the app** (WhatsApp, etc.) and upload them to their own KYA KARU.

**Version 2 adds the social / public layer:** shared class timetables, crowdsourced seniors' exam schedules per college/course, and community features.

## Consequences

- Removed from Phase 1: "join your class's timetable" and crowdsourced exam schedules. Both are listed under Version 2.
- Uploading a file the student received on WhatsApp must be quick. Phase 1 adds **"Share to KYA KARU"**: the installed PWA appears in the phone's share menu (Web Share Target), so a photo can go from WhatsApp straight into the app. (Supported on Android; on iPhone, students use normal upload.)
- The data model should still store **college, course, year and semester** on each student and schedule, so Version 2 can connect students without a migration.
- Privacy is simpler in Version 1: no data is shown to other users.
