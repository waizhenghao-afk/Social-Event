# HappenU Backend — WIX1002 FOP & Hackathon Hard Constraints

Every contributor editing `backend/` MUST follow these non-negotiable academic & competition rules:

1. **Pure Java Only (Zero External Libraries):** No Spring Boot, Gson, Jackson, org.json, Maven, or external JARs. Must compile with standard JDK `javac`.
2. **NO Java Collections Framework (`java.util.*`) for Object Storage:**
   - Banned: `ArrayList`, `LinkedList`, `HashMap`, `HashSet`, `TreeMap`, `List`, `Map`, `Set`, `Vector`, `Hashtable`.
   - Required: Plain Java arrays (e.g., `Event[]`, `User[]`, `Registration[]`) with separate `int` counter variables and explicit loop-based add/resize/search/edit/delete/sort.
3. **Inheritance & Polymorphism:** `abstract class User` with concrete subclasses `StudentUser`, `VerifiedOrganiserUser`, `AdminUser` overriding role/permission/quota/priority methods.
4. **Custom Exceptions:** Mandatory `AIServiceException` plus domain-specific checked exceptions (`AuthenticationException`, `UnauthorizedActionException`, `EntityNotFoundException`, `DuplicateRegistrationException`, `EventFullException`, `RegistrationClosedException`, `ScheduleConflictException`, `InvalidInputException`, `DataPersistenceException`). Never crash on bad input.
5. **Text-File Persistence (`.txt`):** All data saved to `.txt` files in `backend/data/` and reloaded on restart. Generated reports must also be saved to `.txt` files in `backend/reports/`.
6. **AI Integration Gateway (`AIHelper`):**
   - Route ALL AI requests through `AIHelper.ask(String prompt)`.
   - Use `java.net.HttpURLConnection` directly.
   - Build and parse JSON using `String` methods (`indexOf`, `substring`) — no JSON libraries.
   - Load API key/endpoint/model from gitignored `backend/config.txt` (never hardcode or commit keys).
   - Throw `AIServiceException` on missing key, network failure, or API error; catch cleanly so non-AI features keep running.
   - Log every AI reply shown to users into `backend/data/ai_log.txt`.
   - Never send PII (emails, passwords, matric numbers) to AI prompts (ILMU ToS §6.3), label AI outputs clearly (§3.3.12), and keep human Admin review for organiser verification (§3.3.10, §4.3.4).
   - Pass live event records from `Event[]` into recommendation prompts so AI never fabricates events.
