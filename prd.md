Product Requirements Document (PRD)
Project: Fair Social Connection Platform
Product specification

FRIENDZY
Friendship • Dating • Genuine People • Nearby Discovery








dribbble.com


Specification	Decision
Product type	Social + Dating Web Platform
Primary experience	Mobile-first, app-like website
Frontend	Next.js + TypeScript
Backend	Node.js + Express + TypeScript
Database	PostgreSQL
ORM	Prisma
Database hosting	Neon
Authentication	Secure OTP + session authentication
Realtime	Socket.IO
Maps	Map provider integration
Deployment	Vercel + Backend hosting
Initial market	India
Target audience	Adults aged 18+


Product vision

Build a fair social connection platform where people can discover genuine people, make friends, find romantic connections and chat without gender-based subscription barriers, fake profiles or forced payments.
1. Core product principles
The entire platform must follow these non-negotiable rules.
1. Equal treatment for all genders.
2. No gender-based subscription or messaging restrictions.
3. Friendship and Dating must be separate modes.
4. Users must control whom they want to discover.
5. Only adults (18+) can use the platform.
6. Fake profiles, impersonation and spam must be actively detected.
7. Nearby discovery must protect exact location.
8. Users must have complete control over blocking, reporting and privacy.
9. No paid coins, paid messages or artificial chat restrictions.
10. Basic discovery, matching and normal messaging remain free.
2. Reference UI – design specification








dribbble.com


The uploaded screenshot is the primary visual reference. The AI UI generator must study its layout and reproduce its visual language rather than generate a generic dating application.
2.1 Color palette
Element	Color
Main background	#FBF5FA
Primary pink	#D978C7
Light pink	#F4DFF0
Lavender	#E8D7F0
Dark text	#301B35
Secondary text	#8A7C8D
Card background	#FFFFFF
Verified green	#36B982

2.2 UI design rules
- Use a soft pink and lavender aesthetic.
- Use rounded profile images and cards.
- Profile cards must use large photographs.
- Use subtle shadows, not heavy shadows.
- Use thin borders and soft backgrounds.
- Use pill-shaped filters and mode selectors.
- Use clean typography, such as Inter or Plus Jakarta Sans.
- Keep sufficient whitespace.
- Use small, elegant icons.
- Avoid excessive gradients.
- Avoid excessive cards inside cards.
- Avoid generic dashboard layouts.
- Avoid dark mode as the default.
- Avoid oversized headings.
- Avoid excessive animations.
- Use subtle transitions and micro-interactions.
2.3 Responsive behavior
Mobile
Primary target











- Target viewport: 360–430px.
- App-like full-screen layout.
- Fixed bottom navigation.
- Touch-friendly controls.
- No horizontal overflow.
- Cards and images adapt to screen width.
  
  Tablet
- Responsive two-column layouts where suitable.
- Larger profile grids.
- Preserve visual identity.
  
  Desktop
- Centered content with a reasonable maximum width.
- Sidebar or top navigation.
- Two or three-column discovery grid.
- Avoid stretching mobile cards across the entire desktop.

Critical instruction for UI AI: Mobile is not a compressed desktop website. Design mobile first, and preserve the reference screenshot's app-like appearance at mobile widths.
3. Application navigation
The primary navigation should have five sections, inspired by the screenshot.
Home

Discover

Create

Matches

Chats



Illustrative mobile bottom navigation. Active icon uses the primary pink color.

Additional screens:
- Login and registration
- Profile setup
- Verification
- Notifications
- User profile detail
- Settings
- Privacy and safety centre
- Subscription information (only if optional premium is introduced later)
4. Complete feature requirements
Module A: Authentication and onboarding
Registration
- Email registration.
- Mobile number verification through OTP.
- Secure password authentication if password login is enabled.
- Google login as an optional method.
- Unique user account.
- Age confirmation (18+).
- Terms and Privacy Policy acceptance.
Onboarding flow
1. Welcome screen
2. Create account / Login
3. Verify mobile or email
4. Confirm age eligibility
5. Select gender
6. Select interested-in preferences
7. Choose Friend Mode, Dating Mode or both
8. Add profile photos
9. Enter name, date of birth and bio
10. Select interests and hobbies
11. Optional location permission
12. Complete verification
13. Enter Home / Discover

Important: Users should be able to keep their profile hidden until setup and required verification are complete.
Module B: Friend Mode
Purpose: Help users find genuine friends.

Features:
- Discover people interested in friendship.
- Filter by age range.
- Filter by distance.
- Filter by interests.
- View profile information.
- Send connection requests.
- Accept or reject requests.
- Mutual connection.
- Free messaging after connection.
- Unmatch or disconnect.
- Block and report.
- Friendship interests and compatibility.
Friend Mode must not automatically use Dating Mode preferences.
Module C: Dating Mode
Purpose: Help adults discover mutually interested romantic connections.

Features:
- Dating profile.
- Like and pass.
- Mutual matching.
- Match notifications.
- Match compatibility indicators.
- Free messaging after mutual match.
- Unmatch.
- Report and block.
- Dating preferences.
- Distance and age filters.
- Hide profile option.
Matching rules
- A user should only discover profiles compatible with their selected preferences.
- Gender and interested-in settings must be configurable.
- Age preferences must be respected.
- Blocked users must never appear again.
- Suspended users must not appear.
- A match requires mutual interest.
- No fake match counts or misleading compatibility percentages.
Module D: Home / Feed
Inspired by the first screen in the screenshot.










Features:
- Brand logo.
- Notification icon.
- User stories.
- Friend / Dating mode switch.
- Interest-based content feed.
- Question cards.
- Photo posts.
- Like and comment.
- Share.
- Report content.
- Create post.
- Content moderation.
Home should feel like a social platform, not just a swipe-based dating app.
Module E: Discover
Inspired by the second screen.










Features:
- Discover heading.
- Search.
- Filter button.
- New profiles section.
- Profile cards.
- Distance display.
- Age display.
- Approximate city/area.
- Online status (optional).
- Interest chips.
- Around Me section.
- Nearby users.
- Profile detail page.
- Like / connect actions.
Filters
- Age range.
- Gender preference.
- Distance.
- Interests.
- Verification status.
- Friendship / Dating.
- Online status (optional).
Filters must be enforced by backend queries, not just by hiding cards in the frontend.
Module F: Nearby discovery
Features:
- Discover people within a selected radius.
- Default radius: 5 km.
- Options: 2, 5, 10, 25 and 50 km.
- Optional map view.
- Approximate distance.
- Nearby profile cards.
- Location permission controls.
- Disable location discovery.
Privacy rules:
- Never expose exact coordinates through public APIs.
- Never display a user's home address.
- Do not expose real-time movement.
- Use approximate or privacy-adjusted coordinates.
- Avoid showing exact map pins for individual users.
- Apply minimum-area or distance-privacy protections.
- Allow users to hide from nearby discovery.
Nearby discovery should work in both Friend and Dating modes, with the correct mode-specific preferences.
Module G: Matches
Inspired by the third screen.










Features:
- Likes received.
- Connections.
- Mutual matches.
- Match profile grid.
- Profile photos.
- Name and age.
- Approximate distance.
- Verified badge.
- New match indicator.
- Match detail.
- Start chat.
- Unmatch.
- Report.
Do not show fabricated match percentages. If a compatibility score is implemented, it must be based on an explainable, documented calculation.
Module H: Chat and messaging
Features:
- Real-time messaging.
- Text messages.
- Emoji.
- Image sharing with safety controls.
- Voice notes (later phase).
- Message timestamps.
- Read receipts (optional).
- Online status (optional).
- Typing indicator.
- Block user.
- Report conversation.
- Delete conversation from personal inbox.
- Unmatch/disconnect.
Rules:
- No paid messages.
- No coins.
- No gender-based message restrictions.
- Friend Mode: accepted connection required.
- Dating Mode: mutual match required.
- Rate-limit spam and abusive messaging.
Module I: Profile management
Profile fields:
- Profile photo.
- Name/display name.
- Date of birth.
- Age (calculated from DOB).
- Gender.
- Interested in.
- Bio.
- Interests.
- Hobbies.
- City/area.
- Verification status.
- Mode availability.
- Relationship intentions (Dating Mode).
- Friendship intentions (Friend Mode).
Features:
- Edit profile.
- Upload/remove photos.
- Reorder photos.
- Update interests.
- Change discovery preferences.
- Pause profile.
- Delete account.
- Privacy settings.
Module J: Verification and anti-fraud
This is a critical platform module.

Verification levels:
1. Email verified.
2. Mobile verified.
3. Live selfie/liveness verified.
4. Profile photo similarity checked.
5. Manual review when necessary.
Anti-fraud systems:
- Duplicate account detection.
- Suspicious device activity.
- Repeated account creation.
- Spam detection.
- Photo impersonation detection.
- Suspicious link detection.
- Fake profile reports.
- Rate limits.
- Automated risk scoring.
Suspension workflow:
- Suspicious activity detected.
- Account temporarily restricted if necessary.
- Evidence reviewed.
- User notified of the decision where appropriate.
- Appeal option.
- Confirmed fraud: suspension or permanent ban.
Do not permanently ban someone solely because multiple users reported them. Reports must be reviewed and abuse of reporting must also be controlled.
Module K: Notifications
- New connection.
- New match.
- New message.
- Like received.
- Connection request.
- Verification status.
- Safety alerts.
- Account status.
- Notification preferences.
Module L: Admin dashboard
Admin must be able to manage the platform without directly manipulating the database.

Features:
- Total users.
- Active users.
- New registrations.
- Friend Mode activity.
- Dating Mode activity.
- Verification statistics.
- Reported accounts.
- Pending reviews.
- Suspended accounts.
- Banned accounts.
- Content moderation.
- User search.
- User details.
- Report investigation.
- Appeal management.
- Audit logs.
- Platform settings.
Admin roles:
- Super Admin.
- Moderator.
- Support Agent.
Only authorized roles can access sensitive information.

5. Complete development roadmap – phase-wise
Build the application in the following order. Each phase must be completed and tested before moving to the next.
Phase 1 – Project foundation
Foundation

Objective: Create the complete development environment.

Frontend:
- Initialize Next.js with App Router.
- Configure TypeScript.
- Configure Tailwind CSS.
- Set up reusable UI components.
- Create responsive layout.
- Configure fonts and design tokens.
- Set up image handling.
Backend:
- Create separate Express + TypeScript application.
- Configure environment variables.
- Configure CORS.
- Add Helmet security middleware.
- Add centralized error handling.
- Add request validation using Zod.
- Add structured logging.
Database:
- Create Neon PostgreSQL database.
- Configure Prisma.
- Establish database connection.
- Create initial schema and migrations.
Deliverable: Working frontend, backend and database connection.

Phase 2 – Authentication and onboarding
- Registration and login.
- OTP verification.
- Google authentication (optional).
- Secure session management.
- Age verification.
- Gender and discovery preferences.
- Friend/Dating mode selection.
- Profile creation.
- Photo uploads.
- Interest selection.
- Protected routes.
Deliverable: A user can register, verify and create a complete profile.

Phase 3 – Profile and preferences
- Profile viewing.
- Profile editing.
- Multiple photos.
- Bio and interests.
- Gender preferences.
- Age range.
- Discovery preferences.
- Mode availability.
- Pause and delete account.
Deliverable: Fully functional user profiles.

Phase 4 – Friend Mode
- Friend discovery.
- Interest-based recommendations.
- Friend requests.
- Accept/reject requests.
- Mutual connections.
- Friend-specific filters.
- Friend list.
Deliverable: Complete friendship connection flow.

Phase 5 – Dating Mode
- Dating discovery.
- Like/pass actions.
- Mutual matching.
- Match records.
- Match notifications.
- Dating preferences.
- Unmatch and block.
- Matching recommendation logic.
Deliverable: Complete dating matching flow.

Phase 6 – Discover and nearby
- Discover profile cards.
- Search.
- Interest filters.
- Distance filters.
- Nearby discovery.
- Location permission.
- Approximate distance calculation.
- Optional map integration.
- Location privacy protections.
Deliverable: Users can discover compatible people nearby.

Phase 7 – Social feed
- Home feed.
- Stories (optional).
- Create posts.
- Upload images.
- Likes.
- Comments.
- Interest-based feed.
- Report content.
- Moderation.
Deliverable: Working social experience.

Phase 8 – Real-time chat
- Socket.IO integration.
- Conversation creation.
- Real-time messaging.
- Message persistence.
- Typing indicator.
- Online status.
- Read receipts.
- Image messages.
- Message rate limits.
- Block and report.
Deliverable: Secure, persistent real-time chat.

Phase 9 – Verification and safety
- Mobile verification.
- Live selfie verification.
- Profile photo checks.
- Duplicate detection.
- Spam detection.
- User reporting.
- Moderation queue.
- Account restrictions.
- Suspension and appeals.
- Safety centre.
Deliverable: Operational trust and safety system.

Phase 10 – Admin dashboard
- Admin authentication.
- Role-based access.
- User management.
- Report management.
- Verification review.
- Account suspension.
- Appeals.
- Analytics.
- Audit logs.
Deliverable: Complete administration system.

Phase 11 – Notifications and polish
- In-app notifications.
- Email notifications.
- Push notifications (PWA support).
- Notification settings.
- Loading states.
- Empty states.
- Error states.
- Skeleton loading.
- Accessibility.
- Performance optimization.
Deliverable: Production-quality user experience.

Phase 12 – Testing and deployment
- Unit tests.
- API integration tests.
- Authentication tests.
- Matching tests.
- Location privacy tests.
- Chat tests.
- Security testing.
- Mobile responsive testing.
- Load testing.
- Production deployment.
- Monitoring and backups.
Deliverable: Production-ready platform.

6. Technical architecture
System architecture
User browser / Mobile PWA

Mobile, tablet and desktop


Next.js + TypeScript

UI • App Router • Server rendering • Client interactions

REST API + Socket.IO

Node.js + Express + TypeScript

Authentication • Business logic • Matching • Chat • Moderation


Prisma ORM

Database queries • Relations • Migrations


Neon PostgreSQL

Users • Profiles • Matches • Messages • Posts • Reports


External services
Cloudinary / S3

Profile photos and media


Maps provider

Maps and location search


Email / SMS

OTP and notifications


Verification provider

Liveness and identity checks




6.1 Suggested project folder structure
Use a monorepo with separate frontend and backend applications.

fairconnect/
├── apps/
│   ├── web/
│   │   ├── src/
│   │   │   ├── app/
│   │   │   ├── components/
│   │   │   ├── features/
│   │   │   │   ├── auth/
│   │   │   │   ├── home/
│   │   │   │   ├── discover/
│   │   │   │   ├── friends/
│   │   │   │   ├── dating/
│   │   │   │   ├── matches/
│   │   │   │   ├── chat/
│   │   │   │   └── profile/
│   │   │   ├── hooks/
│   │   │   ├── lib/
│   │   │   └── types/
│   │   └── public/
│   │
│   └── api/
│       ├── src/
│       │   ├── modules/
│       │   │   ├── auth/
│       │   │   ├── users/
│       │   │   ├── profiles/
│       │   │   ├── preferences/
│       │   │   ├── friends/
│       │   │   ├── dating/
│       │   │   ├── matches/
│       │   │   ├── discovery/
│       │   │   ├── locations/
│       │   │   ├── messages/
│       │   │   ├── posts/
│       │   │   ├── notifications/
│       │   │   ├── verification/
│       │   │   ├── reports/
│       │   │   └── admin/
│       │   ├── middleware/
│       │   ├── config/
│       │   ├── sockets/
│       │   ├── utils/
│       │   └── app.ts
│       └── prisma/
│           ├── schema.prisma
│           └── migrations/
│
├── packages/
│   └── shared/
│       └── types/
├── package.json
└── README.md



Rules:
- Keep frontend and backend independent.
- Frontend must never connect directly to PostgreSQL.
- All business logic belongs in the backend.
- Use shared TypeScript types where appropriate.
- Keep modules independent and maintainable.
- Do not build everything in one huge component or controller.
7. Database design – PostgreSQL + Prisma
The following entities should be included in the database design.
Model	Responsibility
User	Authentication and account
Profile	Personal profile details
UserPreference	Gender, age and discovery preferences
UserMode	Friend/Dating availability
Interest	Available interests
UserInterest	User's selected interests
ProfilePhoto	Profile images
Verification	Verification status and review
FriendRequest	Friendship requests
Friendship	Accepted connections
Like	Dating likes
Match	Mutual dating matches
Conversation	Chat conversations
ConversationMember	Conversation participants
Message	Chat messages
Post	Social feed posts
PostLike	Post likes
Comment	Post comments
Story	Temporary stories
UserLocation	Privacy-protected location data
Block	Blocked accounts
Report	User and content reports
Notification	Notifications
DeviceSession	Authenticated sessions
AdminRole	Admin permissions
AuditLog	Administrative actions

Important database rules
- Use UUID primary keys.
- Use foreign key relationships.
- Add indexes for frequently searched fields.
- Add unique constraints to prevent duplicate likes and connections.
- Store dates in UTC.
- Use transactions for mutual match creation.
- Use soft deletion where appropriate.
- Avoid storing unnecessary sensitive information.
- Never store raw passwords.
- Keep verification evidence separate from public profile information.
- Add database migrations for all schema changes.
Important relationships

User 1 ─── 1 Profile
User 1 ─── 1 UserPreference
User 1 ─── N ProfilePhoto
User N ─── N Interest
User 1 ─── N FriendRequest
User N ─── N Friendship
User 1 ─── N Like
User N ─── N Match
Match 1 ─── 1 Conversation
Conversation 1 ─── N Message
User 1 ─── N Post
Post 1 ─── N Comment
User 1 ─── N Notification
User 1 ─── N Report
User 1 ─── N Block



A Match should not be assumed to be identical to a Friendship. Friend and Dating relationships need separate authorization and business rules.
8. Backend API requirements
Use REST APIs with versioning, for example /api/v1.
Module	Example endpoints
Auth	POST /auth/register
Auth	POST /auth/login
Auth	POST /auth/verify-otp
Auth	POST /auth/logout
Profile	GET /profiles/me
Profile	PATCH /profiles/me
Profile	GET /profiles/:id
Preferences	PATCH /preferences
Friends	POST /friends/requests
Friends	PATCH /friends/requests/:id
Dating	POST /dating/likes
Dating	GET /dating/matches
Discover	GET /discover
Nearby	GET /nearby
Chat	GET /conversations
Chat	POST /conversations/:id/messages
Posts	POST /posts
Posts	GET /posts/feed
Reports	POST /reports
Blocks	POST /blocks
Notifications	GET /notifications
Admin	GET /admin/reports
Admin	PATCH /admin/users/:id/status

These are proposed API contracts; request/response schemas and authorization must be specified while implementing each module.
Backend development rules
- Zod validation on all external inputs.
- Centralized error responses.
- Pagination for lists.
- Rate limiting.
- Authentication middleware.
- Authorization middleware.
- Request logging without exposing private data.
- Database transaction handling.
- Input sanitization.
- Secure file upload validation.
- API versioning.
- Consistent response formats.
9. Matching and discovery logic
This is one of the most important parts of the application.
Friend Mode logic
A candidate must:
- Have Friend Mode enabled.
- Be within the selected age range.
- Match the user's discovery preferences.
- Have a compatible discovery preference in return where required.
- Not be blocked by either party.
- Not be suspended or deleted.
- Be eligible for discovery under safety rules.
Rank candidates using:
- Shared interests.
- Approximate distance.
- Profile completeness.
- User-selected discovery preferences.
Dating Mode logic
Example:

User A likes User B.
- If User B has not liked A, it remains a pending like.
- If User B likes A, create a mutual match.
- Create or enable a dating conversation.
- Notify both users.
- Prevent duplicate match records.
All matching decisions must be checked on the server. The frontend cannot create a match by itself.
Discovery performance
- Use cursor pagination.
- Do not fetch every user at once.
- Add appropriate database indexes.
- Cache non-sensitive interest metadata.
- Avoid exposing blocked or ineligible accounts.
- Use PostGIS or suitable geospatial indexing if nearby discovery needs to scale.
10. Security, privacy and legal requirements
These requirements are mandatory before public launch.

Authentication security
- Secure session cookies.
- HttpOnly and Secure cookies.
- CSRF protection where applicable.
- Password hashing with Argon2id or bcrypt.
- OTP expiry and attempt limits.
- Session revocation.
- Device/session management.
Privacy
- Explicit location permission.
- Approximate distance only.
- Data minimization.
- Account deletion workflow.
- Data export workflow.
- Privacy settings.
- Restricted access to identity verification data.
Safety
- 18+ eligibility.
- Harassment reporting.
- Impersonation reporting.
- Scam detection.
- User blocking.
- Moderator review.
- Appeals.
- Evidence retention policy.
- Safety notifications.
India compliance
- Review applicable Digital Personal Data Protection requirements.
- Review IT Act and applicable intermediary/platform obligations.
- Publish Terms of Service and Privacy Policy.
- Establish grievance and user complaint procedures where applicable.
- Obtain appropriate consent for personal data processing.
- Define data retention and deletion policies.
Never treat a simple date-of-birth checkbox as sufficient identity verification. The age assurance process should be risk-appropriate and privacy-conscious.

11. AI UI generation rules – extremely important
This section should be given directly to your UI-generating AI.

The AI must follow these rules throughout the project.
Rule 1: Screenshot-first design
- Use the uploaded three-screen screenshot as the main design reference.
- Reproduce the same pastel pink/lavender visual language.
- Maintain the same overall visual hierarchy.
- Maintain circular story avatars.
- Maintain large photographic profile cards.
- Maintain rounded profile grids.
- Maintain pill-shaped filters.
- Maintain bottom floating navigation.
- Maintain consistent spacing and typography.
- Do not redesign the product into a generic Tinder clone.
Rule 2: Build reusable components
Create reusable components such as:
- BottomNavigation
- TopHeader
- StoryAvatar
- ModeSwitcher
- ProfileCard
- InterestChip
- NearbyProfile
- MatchCard
- VerifiedBadge
- NotificationButton
- FilterSheet
- ProfileDetail
- EmptyState
- LoadingSkeleton
Components must be consistent throughout the application.
Rule 3: Every screen must be complete
Every page must include:
- Loading state.
- Empty state.
- Error state.
- Success feedback.
- Disabled state.
- Responsive behavior.
- Appropriate accessibility labels.
Never create a button that does nothing.
Rule 4: Real data only
- No hardcoded profile data in production.
- No fake match counts.
- No fabricated online status.
- No fake verification badges.
- No fake nearby distances.
- No fake chat messages.
- No simulated successful API responses.
Use realistic seed data only in development.
Rule 5: Mobile experience
- Start designing at 390px width.
- Also test at 360px, 375px, 414px and 430px.
- Use 100dvh appropriately.
- Respect mobile safe areas.
- Avoid browser-like navigation inside the app.
- Use fixed bottom navigation where suitable.
- Make sheets and dialogs touch-friendly.
- Keep scrolling natural.
- Ensure the keyboard does not cover the chat composer.
Rule 6: Development discipline
- Use TypeScript throughout.
- Avoid any wherever possible.
- No unnecessarily complex components.
- No duplicate UI implementations.
- Keep business logic out of presentation components.
- No unnecessary animations.
- Use meaningful component and variable names.
- Keep files reasonably small.
- No unnecessary dependencies.
- Do not create placeholder functionality and claim it is complete.
12. Recommended development tools and libraries
Purpose	Technology
Frontend	Next.js App Router
Language	TypeScript
Styling	Tailwind CSS
UI primitives	shadcn/ui
Icons	Lucide React
Forms	React Hook Form
Validation	Zod
API state	TanStack Query
Backend	Node.js + Express
Realtime	Socket.IO
ORM	Prisma
Database	Neon PostgreSQL
Authentication	Secure cookie sessions
Image storage	Cloudinary or S3-compatible storage
Maps	Mapbox or Google Maps
Testing	Vitest + Playwright
Deployment	Vercel + Node hosting

Do not add Redux unless actual application complexity justifies it. Do not use localStorage as the source of truth for authentication.
13. Deployment architecture
Vercel

Frontend

Next.js production website and PWA.
Node.js hosting

Backend

Express REST API and Socket.IO server. Use a hosting provider that supports persistent WebSocket connections.
Neon

Database

Managed PostgreSQL with separate development and production environments.
Media storage

External

Profile photos and uploaded content stored separately from PostgreSQL.
Deployment rules:
- Separate development, staging and production environments.
- Never commit .env files.
- Keep production secrets on the hosting platform.
- Run Prisma migrations through a controlled deployment process.
- Configure CORS for trusted frontend origins.
- Enable HTTPS.
- Configure database backups and recovery.
- Monitor API errors and server health.
14. MVP vs future features
Do not try to build every feature simultaneously. Launch a reliable core product first.
Feature	MVP	Later
Authentication	Yes	
18+ eligibility	Yes	
Profile creation	Yes	
Friend Mode	Yes	
Dating Mode	Yes	
Mutual matching	Yes	
Basic chat	Yes	
Discover	Yes	
Nearby discovery	Yes	
Profile verification	Basic + liveness	Advanced checks
Block/report	Yes	
Admin moderation	Yes	
Social feed		Yes
Stories		Yes
Voice notes		Yes
Video calling		Yes
AI safety detection		Yes
Advanced recommendations		Yes
PWA installation		Yes

My suggestion: First launch a trustworthy Friend + Dating + Discovery + Chat experience. A social feed is not essential to validate the core idea.
15. Acceptance criteria – when is the platform actually complete?
A phase is not complete just because its UI looks good.

The following must work:
- [ ] A new user can register and authenticate.
- [ ] Under-18 users cannot access the platform.
- [ ] A user can complete their profile.
- [ ] Users can independently enable Friend and Dating modes.
- [ ] Discovery respects gender and interested-in preferences.
- [ ] Friend requests work correctly.
- [ ] Dating likes produce matches only when mutual.
- [ ] Nearby discovery uses real location data with privacy safeguards.
- [ ] No exact user coordinates are exposed.
- [ ] Chat works in real time and persists after refresh.
- [ ] Blocked users cannot contact or discover each other.
- [ ] Reports reach the moderation system.
- [ ] Suspended accounts cannot continue normal platform activities.
- [ ] Admin authorization is enforced on the backend.
- [ ] No gender-based payment restrictions exist.
- [ ] Mobile layouts work without horizontal overflow.
- [ ] API validation and security tests pass.
- [ ] Account deletion and privacy workflows work.

16. Master prompt for your UI development AI
Use this prompt when starting UI development in Claude Code, Cursor, Windsurf or another coding agent. Attach your reference screenshot.
Project: Fair Social Connection Platform
You are a senior UI/UX designer and frontend architect.

Build a premium, production-quality, mobile-first social connection platform called FRIENDZY.
Primary Design Reference
Use the attached reference image as the primary visual direction.

The design must closely follow its:
- Pastel pink and lavender theme.
- Soft white/pink backgrounds.
- Circular story avatars.
- Large photographic profile cards.
- Rounded match cards.
- Pill-shaped filters.
- Elegant typography.
- Floating bottom navigation.
- Soft shadows and subtle borders.
Do not create a generic dating website or dashboard.
Technology
- Next.js App Router
- TypeScript
- Tailwind CSS
- shadcn/ui
- Lucide React
- React Hook Form
- Zod
- TanStack Query
Product Modules
1. Authentication and onboarding.
2. User profiles.
3. Friend Mode.
4. Dating Mode.
5. Home feed.
6. Discover.
7. Nearby discovery.
8. Matches.
9. Real-time chat.
10. Notifications.
11. Verification.
12. Privacy and safety.
13. Admin dashboard.
Design Requirements
Mobile is the primary platform.

At 360–430px:
- The website must feel like a native mobile application.
- Use fixed bottom navigation.
- Preserve the screenshot's layout and visual hierarchy.
- Use full-width responsive content.
- Avoid desktop-style sidebars.
- Avoid horizontal scrolling.
- Respect safe areas.
- Make all controls touch-friendly.
Desktop:
- Use a centered responsive layout.
- Introduce appropriate side navigation where useful.
- Use wider discovery and match grids.
- Preserve the original design identity.
Engineering Requirements
- Build reusable components.
- Use strict TypeScript.
- Keep components modular.
- Use real backend APIs.
- Do not hardcode production user data.
- Implement proper loading, error and empty states.
- Do not create non-functional buttons.
- Do not put business logic in UI components.
- Follow accessibility best practices.
- Optimize images and performance.
- Never expose authentication tokens or sensitive data to client-side code.
Development Instructions
Build one phase at a time according to the supplied PRD.

Before implementing a phase:
1. Inspect the existing project.
2. Understand the architecture.
3. Identify dependencies.
4. Plan the implementation.
5. Implement the feature.
6. Test mobile and desktop.
7. Verify API integration.
8. Report completed work and remaining tasks.
Never silently skip features. Never mark unfinished functionality as complete.

The attached reference screenshot is the primary visual design requirement throughout development.




17. My recommended execution strategy
Ek important suggestion: poora platform ek hi prompt mein AI se generate mat karwana. Isse inconsistent UI, broken APIs aur unnecessary code create ho sakta hai.

Is order mein kaam karna:
1. First: UI prototype
   
   Authentication, Home, Discover, Matches, Profile aur Chat ke static UI screens banao. Screenshot se visual matching karo.
2. Second: Backend foundation
   
   Express, PostgreSQL, Prisma, Neon, authentication aur database relationships.
3. Third: Core functionality
   
   Friend Mode, Dating Mode, matching, discovery aur chat.
4. Fourth: Trust and safety
   
   Verification, moderation, reports, privacy aur admin dashboard.
5. Fifth: Production launch
   
   Testing, performance, security aur deployment.