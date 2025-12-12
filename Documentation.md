This document contains a complete breakdown of all identified bugs, the fixes applied, preventive measures, and validation tests for each ticket.

## Documentation Structure

Each ticket in this document is organized into four sections to provide a complete overview of the issue, the solution, and its validation:

1. **Root Cause**
2. **Fix**
3. **Preventive Measures**
4. **Test**

---

# Ticket UI-101: Dark Mode Text Visibility

## Root Cause

The application applied global text color through the body element using CSS variables for light and dark mode. In dark mode, the body text color became light (`--foreground: #ededed`), and this color was inherited by all child elements, including form inputs.

However, input backgrounds were not styled anywhere in the system and therefore defaulted to the browser’s default light background.

This mismatch resulted in light text on a light input background, making user-entered text invisible.

## Fix

I added explicit dark-mode and light-mode styles for all form controls (`input`, `textarea`, `select`) in the global stylesheet.

The fix ensures both background and text colors switch appropriately when dark mode is active, preventing inheritance-based styling from producing unreadable states.

## Preventive Measures

* Always explicitly style both background and text colors for form controls when implementing theme switches.
* Avoid relying solely on body-level text color inheritance for interactive elements.
* Add a dark-mode visual QA step for all forms, particularly user input fields.
* Consider using a shared Input component to centralize form control styling and reduce the chance of inconsistent theming.

## Test

| Input / Action                | Expected                   |
| ----------------------------- | -------------------------- |
| Enable dark mode → open input | ✔️ Text visible on dark bg |
| Dark mode → type in textarea  | ✔️ Text readable           |
| Dark mode → select dropdown   | ✔️ Label + value visible   |
| Switch to light mode          | ✔️ Light theme restored    |

---

# Ticket VAL-201: Email Validation Problems

## Root Cause

The signup and login forms relied on a very loose regex and did not perform any higher-level validation checks. This allowed structurally valid but clearly incorrect emails (such as domains ending in `.con`) to pass client-side validation.

Additionally, the signup form previously transformed emails to lowercase on the client without informing the user, which created confusing behavior and violated expected input integrity.
Because of these gaps, invalid addresses were being submitted to the backend, leading to login failures and user frustration.

## Fix

I updated the validation rules directly in the two pages where email input occurs:

* `app/signup/page.tsx`
* `app/login/page.tsx`

Both pages now use:

* A stricter email pattern to reject malformed addresses early
* A `.con` domain check, which is the most common user typo, and a clear actionable error message
* Removal of client-side lowercase transformations so the user’s email input remains untouched and predictable

This ensures invalid emails are blocked before making a server request and aligns login/signup behavior so both enforce the same rules.

## Preventive Measures

* Apply identical validation rules across all entry points where the user can input an email address (signup, login, profile update, etc.).
* Avoid mutating user-visible fields silently; any normalization (like lowercasing) should happen only on the server for lookup/storage, not in the UI.
* Maintain a single, shared email validation schema to prevent the frontend and backend from drifting apart.
* Incorporate tests around common typo cases so regressions are caught early.

## Test

| Input                           | Expected                    |
| ------------------------------- | --------------------------  |
| `notanemail`                    | ❌ Invalid                  |
| `user@`                         | ❌ Invalid                  |
| `@example.com`                  | ❌ Invalid                  |
| `user@example`                  | ❌ Invalid                  |
| `user@example..com`             | ❌ Invalid                  |
| `user@example.con`              | ❌ Invalid                  |
| `TEST.User+tag@Example.Com`     | ✔️ Valid (preserve casing)  |
| Invalid email on signup + login | ✔️ Both reject              |

---

# Ticket VAL-202: Date of Birth Validation

## Root Cause

The signup form accepted any date value provided by the user without validating whether the date was logically possible or compliant with banking requirements.

There were no checks to prevent future dates (such as 2025 or later) and no age verification to ensure the user was at least 18 years old.

As a result, users could enter unrealistic or non-compliant birth dates, creating both data integrity issues and regulatory risks.

## Fix

I added explicit date validation logic to the `dateOfBirth` field inside:

* `app/signup/page.tsx` (Step 2 of the registration flow)

The updated validation now:

* Rejects any date that is in the future
* Calculates the user's age and prevents registration if they are under 18
* Provides clear, user-friendly error messages for both cases

This ensures that invalid or non-compliant birth dates are blocked before the form can proceed to the next step.

## Preventive Measures

* Always validate date fields for logical correctness (no future dates, no impossible ranges).
* Implement business-rule checks, such as minimum age in the UI and ideally reinforce them on the backend as a safety net.
* Add QA test cases for edge conditions (e.g., exactly 18 years old today, tomorrow minus 18 years, leap-year dates).
* For multi-step forms, ensure critical fields (like DOB for compliance) are validated early to prevent users from progressing with invalid data.

## Test

| Input DOB   | Expected    |
| ----------- | ----------  |
| Future date | ❌ Invalid  |
| Age = 17    | ❌ Underage |
| Age = 18    | ✔️ Valid    |
| 1990-01-01  | ✔️ Valid.   |

---

# Ticket VAL-203: State Code Validation

## Root Cause

The signup form only validated the state field using a simple format check (`^[A-Z]{2}$`).
While this ensured users entered two uppercase letters, it did not verify whether the value represented a real U.S. state or territory code.

As a result, invalid values such as "XX" or "ZZ" were accepted, creating inaccurate address records and potential issues for banking communications and identity verification.

## Fix

I enhanced the state field validation in:

* `app/signup/page.tsx` (Step 3 of the registration flow)

The updated logic now:

* Accepts two letters in any case (e.g., "ca", "Ca", "CA")
* Converts the input to uppercase internally
* Checks the normalized value against a list of valid U.S. state and D.C. codes
* Rejects any code that is not a legitimate state abbreviation

This ensures that users cannot enter fictional or invalid state codes while keeping input behavior flexible and user-friendly.

## Preventive Measures

* Avoid relying solely on regex-based format checks for fields with restricted domain values (states, countries, currencies, etc.).
* Always validate against a canonical list when the field is enumerable (e.g., states, card types, countries).
* Consider centralizing reference data (state lists, country lists, etc.) so the same validation is reused across frontend and backend.
* Add automated tests for both valid and invalid state codes to prevent regressions.

## Test

| Input              | Expected                 |
| ------------------ | -----------------------  |
| `ca`, `Ca`, `CA`   | ✔️ Valid → stored as CA  |
| `XX`, `ZZ`         | ❌ Invalid               |
| `A`, `CAL`, `1A`   | ❌ Invalid               |
| All official codes | ✔️ Valid                 |

---

# Ticket VAL-204: Phone Number Format

## Root Cause

The signup form validated phone numbers using a very simple regex (`^\d{10}$`) that only enforced “exactly 10 digits.”

This caused two major issues:

1. It did not support international phone numbers at all.
2. It treated any 10-digit string as valid (including values like 0000000000), without enforcing a realistic structure or standard.

As a result, the system accepted low-quality or unusable phone numbers and did not meet expectations for international users.

## Fix

I updated the phone number validation logic in:

* `app/signup/page.tsx` (Step 2 of the registration flow)

The new validation:

* Accepts standard 10-digit US numbers (`4155551212`)
* Accepts international numbers in E.164 format (`+14155551212`, `+447911123456`)
* Rejects values that are neither a valid 10-digit US number nor a valid E.164 number
* Provides a clear error message guiding the user toward correct formats

This balances usability for US users with proper support for international numbers while blocking clearly invalid inputs.

## Preventive Measures

* Use well-defined standards (like E.164) for phone number fields in financial or notification-critical systems.
* Avoid overly permissive regexes that only check length or digits without context.
* Centralize phone validation logic to keep frontend and backend consistent.
* Add tests for US numbers, international numbers, and boundary cases (too short, too long, missing +, non-numeric characters).

## Test
| Input           | Expected                |
| --------------- | ----------------------  |
| `4155551212`    | ✔️ Valid US             |
| `+14155551212`  | ✔️ Valid E.164          |
| `+447911123456` | ✔️ Valid international  |
| `12345`         | ❌ Invalid              |
| `+1`            | ❌ Invalid              |
| `+12abc3456`    | ❌ Invalid              |
| `0000000000`    | ❌ Invalid              |

---

# Ticket VAL-205: Zero Amount Funding

## Root Cause

The funding form in the account funding modal validated the amount field with a `min` rule set to `0.0` while the error message stated that the amount must be at least `$0.01`.

Because of this mismatch, a value of `0` (or `0.00`) was considered valid and sent to the backend as a legitimate funding request, resulting in zero-amount transactions being created.

The issue was in:

* `components/FundingModal.tsx`

## Fix

I updated the validation for the amount field in `FundingModal` so that:

* The incorrect `min: { value: 0.0 }` rule was removed.
* A custom validator now parses the amount as a number and rejects any value not strictly greater than zero.
* Existing format and maximum-amount rules remain intact.

With this change, `$0` and `$0.00` are no longer accepted, and only positive amounts can proceed.

## Preventive Measures

* Ensure validation rules and error messages reflect the same business logic.
* Use explicit numeric validation (`num > 0`) for monetary fields instead of relying only on generic min rules.
* Add backend validation to reject non-positive amounts.
* Include test cases for 0, 0.01, negative numbers, and very large amounts.

## Test

| Input  | Expected   |
| ------ | ---------  |
| `0`    | ❌ Invalid |
| `0.00` | ❌ Invalid |
| `-10`  | ❌ Invalid |
| `0.01` | ✔️ Valid   |

---

# Ticket VAL-206: Card Number Validation

## Root Cause

The card validation logic inside the funding modal relied on two simplistic checks:

1. A regex requiring the card number to be exactly 16 digits.
2. A prefix check allowing only numbers starting with “4” (Visa) or “5” (Mastercard).

This incorrectly rejected many valid card types (AmEx, Discover, JCB, UnionPay, Diners Club).
The system also did not use the Luhn algorithm, meaning many invalid numbers were accepted.

## Fix

I updated the card validation logic in:

* `components/FundingModal.tsx`

The improvements include:

* Allowing card numbers between 13 and 19 digits
* Removing the “4 / 5 only” prefix restriction
* Validating with the Luhn checksum
* Stripping non-digit characters (spaces, dashes)

This ensures all major card types are accepted and invalid numbers are rejected.

## Preventive Measures

* Avoid hardcoding card prefixes unless performing full BIN detection.
* Follow industry standards (ISO/IEC 7812) for card length and formatting.
* Centralize card validation logic.
* Add tests for both valid and invalid card numbers across all major networks.

## Test

| Input                 | Expected                 |
| --------------------- | -----------------------  |
| Valid Visa (16)       | ✔️ Valid                 |
| Valid AmEx (15)       | ✔️ Valid                 |
| Valid 13-digit        | ✔️ Valid                 |
| Valid 19-digit        | ✔️ Valid                 |
| Fails Luhn            | ❌ Invalid               |
| `4111 1111-1111 1111` | ✔️ Valid (strip spaces)  |
| Contains letters      | ❌ Invalid               |

---

# Ticket VAL-207: Routing Number Optional

## Root Cause

The routing number field was incorrectly marked as required regardless of the selected funding type.

When users selected “card” funding, the routing number did not appear — but because the validation rule was unconditional, routing numbers were not reliably enforced for bank transfers.

This allowed bank funding submissions with no routing number, leading to incomplete ACH transfer data.

The issue was in:

* `components/FundingModal.tsx`

## Fix

I updated routing number validation to be conditional:

* When funding type = **card** → routing number validation is skipped.
* When funding type = **bank** → routing number must:

  * Exist
  * Be exactly 9 digits
  * Pass stricter validation

This ensures routing numbers are always required for bank transfers and never required for card funding.

## Preventive Measures

* Use conditional validation for fields that depend on user choices.
* Reinforce validation on the backend.
* Add tests for both flows (bank requires routing, card does not).
* Document field dependencies to avoid regressions.

## Test

| Input / Action                | Expected    |
| ----------------------------- | ----------  |
| Funding = Card, routing empty | ✔️ Allowed  |
| Funding = Bank, routing empty | ❌ Error    |
| 8-digit routing               | ❌ Invalid  |
| 10-digit routing              | ❌ Invalid  |
| Valid 9-digit routing         | ✔️ Valid    |

---

# Ticket VAL-208: Weak Password Requirements

## Root Cause

The signup form only enforced a minimum password length. It did **not** check for:

* Uppercase letters
* Lowercase letters
* Numbers
* Special characters
* Common weak patterns

This posed a security risk.

The issue was in:

* `app/signup/page.tsx` (Step 1)

## Fix

I expanded password validation to require:

* Minimum 8 characters
* At least one lowercase
* At least one uppercase
* At least one number
* At least one special character
* Rejection of common weak passwords (`password`, `12345678`, etc.)

This aligns the policy with standards for financial apps.

## Preventive Measures

* Maintain a centralized password policy across all flows.
* Enforce the same rules on the backend.
* Consider adding a password strength indicator.
* Periodically review password requirements.

## Test

| Input Password    | Expected           |
| ----------------- | -----------------  |
| `short1!`         | ❌ Too short       |
| `alllowercase1!`  | ❌ No uppercase    |
| `ALLUPPERCASE1!`  | ❌ No lowercase    |
| `NoNumber!`       | ❌ No number       |
| `NoSpecial1`      | ❌ No special char |
| `password`        | ❌ Weak            |
| `12345678`        | ❌ Weak            |
| `Password1!`      | ✔️ Valid           |
| `Str0ng!Pass2025` | ✔️ Valid           |

---

# Ticket VAL-209: Amount Input Issues

## Root Cause

The amount input allowed malformed monetary values with leading zeros, such as:

* `0005`
* `0010.00`
* `000.25`

This produced confusing results and inconsistent downstream formatting.

The issue was in:

* `components/FundingModal.tsx`

## Fix

I updated the amount validator to:

* Reject multiple leading zeros (`0005`, `050`, `000.25`)
* Allow valid amounts (`10`, `10.25`, `0.25`, `9999.99`)
* Require amounts less than one to use a leading zero (`0.25` not `.25`)
* Preserve previous fixes requiring positive non-zero values

This ensures only clean, properly formatted monetary values are accepted.

## Preventive Measures

* Use domain-specific regex for currency fields.
* Validate on both frontend and backend.
* Add tests for leading-zero cases.
* Standardize monetary rules across all financial forms.

## Test

| Input     | Expected   |
| --------- | ---------  |
| `0005`    | ❌ Invalid |
| `050`     | ❌ Invalid |
| `000.25`  | ❌ Invalid |
| `.25`     | ❌ Invalid |
| `00.50`   | ❌ Invalid |
| `10`      | ✔️ Valid   |
| `10.25`   | ✔️ Valid   |
| `0.25`    | ✔️ Valid   |
| `9999.99` | ✔️ Valid   |

---

# Ticket VAL-210: Card Type Detection

## Root Cause

Card validation only checked if the number started with “4” (Visa) or “5” (Mastercard), causing all other valid networks to be rejected even when the Luhn fix was added.

## Fix

I updated card-type detection to:

* Clean the card number

* Validate length (13–19 digits)

* Run Luhn checksum

* Detect card type using accurate BIN/IIN patterns for:

  * Visa
  * Mastercard (including `2221–2720`)
  * American Express
  * Discover
  * JCB
  * Diners Club
  * UnionPay

* Reject any card not matching a recognized network with a clear error message

## Preventive Measures

* Centralize card-type logic.
* Add backend validation.
* Keep BIN/IIN tables updated.
* Add automated tests across networks and edge cases.

## Test

| Input                      | Expected              |
| -------------------------- | --------------------  |
| Valid Visa                 | ✔️ Visa detected      |
| Valid MasterCard           | ✔️ MC detected        |
| Valid AmEx                 | ✔️ AmEx detected      |
| Valid Discover             | ✔️ Discover detected  |
| Valid JCB                  | ✔️ JCB detected       |
| Valid Diners Club          | ✔️ DC detected        |
| Valid UnionPay             | ✔️ UnionPay detected  |
| Valid Luhn but unknown BIN | ❌ Unsupported        |
| Luhn fail                  | ❌ Invalid            |

---

# Ticket SEC-301: SSN Storage

## Root Cause

During user registration, SSNs were being stored in plaintext within the user’s table. The signup mutation spread the entire input object directly into the database insert operation.

This meant the raw nine-digit SSN was written directly to the database without any hashing, encryption, or redaction. Plaintext storage of sensitive identifiers such as SSNs is a severe privacy and compliance risk (GLBA, SOC2, PCI alignment) and exposes users to identity theft in the event of a breach.

The issue originated in:

* `server/routers/auth.ts` (signup mutation)

## Fix

I updated the signup flow to hash the SSN before storing it. Using `bcryptjs`, the SSN is now transformed into a non-reversible, salted hash. When inserting into the database, the hashed value overwrites the original plaintext.

This ensures that the database no longer contains any plaintext SSN values, only secure, irreversible bcrypt hashes. I added a small schema note in `schema.ts` to clarify that the `ssn` column now stores a hash, aligning documentation with actual behavior.

## Preventive Measures

* Never store sensitive identifiers (SSN, passport numbers, TINs) in plaintext. Always hash or encrypt them depending on retrieval requirements.
* Avoid spreading raw request input (`...input`) directly into database operations when the payload contains sensitive fields.
* Ensure API responses do not include sensitive columns such as `ssn`; strip them from user objects before returning them to the client.
* Add automated tests to verify that the signup flow stores hashed SSNs and that no endpoint ever exposes the raw value.
* Include periodic security reviews to identify other sensitive fields that may need hashing, encryption, or redaction.

## Test

| Action                   | Expected              |
| ------------------------ | --------------------- |
| Submit SSN `123-45-6789` | ✔️ Stored hashed only |
| Fetch user               | ✔️ SSN not returned   |
| DB record                | ✔️ No plaintext SSN   |
| Any user API             | ✔️ Never returns SSN  |

---

# Ticket SEC-302: Insecure Random Numbers

## Root Cause

Account numbers were being generated using `Math.random()` in the backend.

`Math.random()` is not cryptographically secure and produces predictable, low-entropy values.
Using it for account numbers introduces several risks:

* Account numbers can be guessed or predicted.
* Collisions are more likely under load.
* Fails security and compliance expectations for financial identifiers.

This logic lived in:

* `server/routers/account.ts`

## Fix

I replaced the insecure `Math.random()`-based generator with a cryptographically secure implementation using Node’s built-in `crypto` module.

This change ensures:

* Account numbers are 10-digit values.
* Numbers are generated using a secure RNG (`crypto.randomInt`).
* The sequence is not predictable or easily guessable.
* The chance of collisions is significantly reduced.

All new accounts now receive securely generated, uniformly distributed account numbers.

## Preventive Measures

* Never use `Math.random()` (or time-based values like `Date.now()`) for security-sensitive identifiers such as account numbers, tokens, or session IDs.
* Standardize on cryptographic APIs (`crypto.randomInt`, `crypto.randomBytes`) for any identifier that must be unpredictable.
* Centralize ID/number generation in utility functions so security fixes apply across the system.
* Add tests or simple checks to assert that generated identifiers have the expected length, format, and sufficient variability across multiple generations.

## Test

| Action            | Expected                  |
| ----------------- | ------------------------- |
| Create account    | ✔️ 10-digit random number |
| Create 3 accounts | ✔️ All unique             |
| Bulk creation     | ✔️ No repeats / sequences |
| Check code        | ✔️ Uses crypto RNG        |

---

# Ticket SEC-303: XSS Vulnerability

## Root Cause

The transaction history page rendered transaction descriptions using an unsafe HTML injection method.

Because the application inserted the raw description directly into the DOM as HTML, any malicious input—such as a `<script>` tag or an image with an `onerror` handler—would execute when viewed by a user.

This created a classic stored XSS vulnerability, where attackers could embed executable JavaScript inside transaction descriptions and have it run for any user who viewed the history table.

The issue was in the transaction list component responsible for rendering each row of transaction data.

## Fix

I replaced the unsafe HTML injection with normal React text rendering. By rendering the description as plain text rather than parsed HTML, React automatically escapes all markup, preventing scripts or HTML tags from executing.

After the fix, any potentially harmful content is displayed literally rather than interpreted by the browser, fully closing the XSS vulnerability.

## Preventive Measures

* Avoid using direct HTML injection methods such as `dangerouslySetInnerHTML` unless necessary.
* When HTML rendering is required, sanitize all user-provided content server-side using a robust HTML sanitization library.
* Perform regular security reviews of all output-rendering components, especially those that display user-generated or database-sourced text.
* Add tests or automated scanning tools to detect unsafe HTML insertion patterns in the codebase.

## Test

| Input                          | Expected             |
| ------------------------------ | -------------------- |
| `<script>alert(1)</script>`    | ✔️ Rendered as text  |
| `<img src=x onerror=alert(1)>` | ✔️ No execution      |
| `Normal description`           | ✔️ Displays normally |
| `<b>bold</b>`                  | ✔️ Shown as text     |

---

# Ticket SEC-304: Session Management

## Root Cause

The system allowed users to accumulate multiple valid sessions simultaneously. Each login created a new session record in the database, but existing sessions were never removed or invalidated. As a result:

* Old tokens remained fully valid until expiration.
* Logging out did not invalidate active sessions on other devices.
* If a token leaked once, it could be reused indefinitely.

This created a security risk where unauthorized access could persist without detection.
The issue originated in the session creation logic inside the login mutation:

* `server/routers/auth.ts`

## Fix

I updated the login flow so that all existing sessions for a user are invalidated before a new one is created. Immediately after verifying the user’s credentials, but before generating a new session token, the system now:

* Deletes all existing sessions belonging to that user.
* Creates a single fresh session associated with the current login.

This ensures that only one active session can exist per user at any given time, and any previously issued tokens instantly become invalid.

Logout functionality already deletes the active session, so both login and logout now enforce proper session revocation.

## Preventive Measures

* Enforce single-session or limited-session policies for sensitive applications.
* Always invalidate old sessions when issuing a new authentication token.
* Ensure session validation checks refer to an active session record in the database.
* Add automated tests verifying that multiple sessions cannot coexist and that logout removes all sessions.
* Periodically audit session management logic for gaps in revocation, expiration, and device policies.

## Test

| Action                      | Expected                    |
| --------------------------- | --------------------------  |
| Login Browser A             | ✔️ Works                    |
| Login Browser B             | ✔️ Works                    |
| Try using A after B logs in | ❌ Rejected (A invalidated) |
| Logout anywhere             | ✔️ All sessions removed     |
| Auth call after logout      | ❌ Rejected                 |

---

# Ticket PERF-401: Account Creation Error

## Root Cause

The account creation process used a fallback mechanism that generated a fake account object whenever the database insert or select failed. This fake object contained:

* `balance: 100`
* `status: "pending"`
* A fabricated ID

This masked underlying database issues and caused users to see incorrect balances.
The fallback logic also prevented proper error detection and made debugging harder.

This issue occurred inside:

* `server/routers/account.ts`

## Fix

I removed the fallback object entirely and replaced the two-step “insert then select” with a single atomic insert using `.returning()`.

The updated logic:

* Performs one insert that returns the actual created account.
* Throws a proper error if no row is returned.
* Returns only real database-backed account data to the client.

Phantom accounts and incorrect balances can no longer occur.

## Preventive Measures

* Avoid fabricated fallback objects in financial workflows.
* Prefer atomic database operations that return real data.
* Surface errors explicitly instead of masking them.
* Add tests verifying that account creation always returns a real persisted record.
* Monitor logs for account creation failures.

## Test

| Action            | Expected                         |
| ----------------- | -------------------------------- |
| Create account    | ✔️ Real DB data returned         |
| Inspect response  | ✔️ No fake values                |
| Simulated failure | ✔️ Proper error, no dummy object |

---

# Ticket PERF-402: Logout Issues

## Root Cause

The logout endpoint always reported success even though it failed to invalidate the user’s active sessions.

It attempted to delete a session by matching the raw JWT string from the cookie against the stored DB token. This often failed due to storage differences, and even when successful, only one session was deleted.

Thus, multiple old sessions remained active.

Issue located in:

* `server/routers/auth.ts` (logout mutation)

## Fix

I simplified logout behavior:

* Instead of matching tokens, the system now identifies the authenticated user from `ctx.user`.
* All sessions for that user are deleted based on `userId`.

This guarantees:

* All existing sessions are invalidated.
* Logout works consistently.
* Old tokens immediately become unusable.

## Preventive Measures

* Prefer server-tracked session identifiers over raw cookie tokens.
* Ensure logout invalidates all sessions, not just one.
* Add tests verifying logout leaves no active sessions.
* Use consistent server-side session validation.

## Test

| Action                  | Expected                 |
| ----------------------- | -----------------------  |
| Multiple sessions exist | ✔️ Visible in DB         |
| Logout on one device    | ✔️ All sessions deleted  |
| Call API after logout   | ❌ Rejected              |
| DB sessions table       | ✔️ Empty for that user   |

---

# Ticket PERF-403: Session Expiry

## Root Cause

Session validation treated sessions as valid if `expiresAt > now`, causing timing issues where expired sessions were still accepted.
Expired sessions were also never cleaned up from the database.

The issue originated in:

* `server/trpc.ts` (session validation)

## Fix

I tightened expiration and cleanup logic:

* Treat sessions as invalid if `expiresAt <= now`.
* Immediately delete expired sessions.
* Set `ctx.user` only if the session is definitively active.
* Retain “about to expire” warnings only when truly valid.

This ensures expired sessions are never mistakenly accepted.

## Preventive Measures

* Treat sessions as invalid exactly at their expiration timestamp.
* Proactively delete expired sessions.
* Add tests confirming immediate rejection and cleanup of expired sessions.
* Monitor authentication logs for repeated expired-token attempts.
* Periodically audit session lifecycle logic.

## Test

| Session State     | Expected              |
| ----------------- | --------------------  |
| Expired session   | ❌ Rejected + deleted |
| `expiresAt = now` | ❌ Rejected           |
| `expiresAt > now` | ✔️ Valid              |
| Near expiry       | ✔️ Still valid        |
| Post-check DB     | ✔️ Expired removed    |

---

# Ticket PERF-404: Transaction Sorting

## Root Cause

Transaction history appeared in inconsistent order because the backend query lacked an `ORDER BY` clause.
SQLite returned rows in arbitrary order, causing recent transactions to appear randomly.

The issue was inside:

* `server/routers/account.ts`

## Fix

I updated the transactions query to:

* Order results by `createdAt DESC`.
* Return the sorted list to the frontend.

Users now always see the most recent transaction first, with stable ordering across reloads.

## Preventive Measures

* Always define `ORDER BY` for user-facing lists.
* Avoid relying on default database order.
* Add tests or visual checks verifying correct ordering.
* Document ordering expectations for API responses.

## Test

| Action            | Expected              |
| ----------------- | --------------------- |
| Create T1, T2, T3 | ✔️ Order = T3, T2, T1 |
| Refresh page      | ✔️ Order unchanged    |
| Add T4            | ✔️ New top entry      |

---

# Ticket PERF-405: Missing Transactions

## Root Cause

After inserting a transaction, the backend attempted to “fetch the created record” using a flawed query:

* No filtering by `accountId`
* Sorting ascending + `limit(1)` returned the **oldest** transaction in the table

Thus the UI repeatedly received the wrong transaction.

Issue located in:

* `server/routers/account.ts` (funding mutation)

## Fix

I replaced the broken lookup with:

* An `INSERT … RETURNING` query that returns the exact inserted transaction.

This guarantees:

* Each funding event creates exactly one transaction.
* The client receives the correct metadata immediately.

Combined with PERF-404 ordering, the history is now complete and correct.

## Preventive Measures

* Never use unfiltered `SELECT` queries to identify new records.
* Always use `RETURNING` when supported.
* Scope validation by `accountId` or `userId`.
* Add tests for sequential funding, transaction counts, and correct ordering.

## Test

| Action         | Expected                   |
| -------------- | -------------------------- |
| 1 deposit      | ✔️ 1 new transaction       |
| 3 deposits     | ✔️ +3 transactions         |
| Check latest   | ✔️ Correct amount + time   |
| Rapid deposits | ✔️ No missing or duplicate |

---

# Ticket PERF-406: Balance Calculation

## Root Cause

Balance drift occurred due to:

* Updating the DB balance
* Then **adding the amount again** in application code
* Using floating-point arithmetic

This caused:

* Compounding errors
* UI vs DB mismatches
* Increasing inaccuracies

Issue found in:

* `server/routers/account.ts`

## Fix

I removed manual recomputation entirely. Balance is now:

* Updated only once in the database
* Fetched from the database and returned as the single source of truth

This eliminates double counting and floating-point drift.

## Preventive Measures

* Never compute financial values twice.
* Avoid floating numbers for currency.
* Use DB as the source of truth.
* Add automated tests verifying balance progression.
* Consider integer-based currency storage (cents).

## Test

| Action              | Expected               |
| ------------------- | ---------------------- |
| Initial 0 → +10     | ✔️ DB/UI = 10          |
| +5                  | ✔️ DB/UI = 15          |
| Many small deposits | ✔️ No drift            |
| Compare API vs UI   | ✔️ They match          |
| Code check          | ✔️ No manual recompute |

---

# Ticket PERF-407: Performance Degradation

## Root Cause

Performance degradation resulted from multiple compounding issues:

* A redundant full-table transaction query after inserts
* A 100-iteration loop recomputing balance
* Duplicate DB + app-level calculations

Each part was inefficient; combined, they slowed down funding operations.

## Fix

Performance improved naturally through earlier fixes:

* Removing the incorrect transaction lookup (PERF-405)
* Removing the 100-iteration loop (PERF-406)
* Consolidating balance updates into a single DB operation

Now the handler only performs necessary work and responds quickly.

## Preventive Measures

* Keep handlers minimal—avoid unnecessary loops or queries.
* Use the database as the sole computation authority.
* Profile high-traffic operations regularly.
* Treat performance issues holistically.

## Test

| Input / Action                                      | Expected                                                      |
| --------------------------------------------------- | ------------------------------------------------------------- |
| User lands on account page                          | ✔️ Balance fetched fresh from DB                              |
| Perform a deposit of +10                            | ✔️ UI updates immediately to new balance                      |
| Perform a withdrawal or second deposit              | ✔️ UI updates with the new balance (no stale cached value)    |
| Navigate to another page and come back              | ✔️ Balance refetched, matches DB                              |
| Open account in Tab A, perform transaction in Tab B | ✔️ Tab A updates after refresh / re-fetch                     |
| Compare API `balance` vs UI `balance`               | ✔️ Always identical                                           |
| Perform multiple rapid transactions                 | ✔️ UI shows final true balance (no lagging or partial update) |

---

# Ticket PERF-408: Resource Leak

## Root Cause

Database initialization unintentionally opened an extra SQLite connection each time the module loaded.

A new `Database` instance was created and stored in an array but never used or closed.
These leaked connections accumulated over time.

Issue identified in:

* `lib/db/index.ts`

## Fix

I removed the secondary unused connection and updated initialization to rely on a single shared SQLite connection.

The same instance now handles schema creation and Drizzle’s adapter.

No additional connections are created, eliminating leaks.

## Preventive Measures

* Maintain a single shared DB connection unless multiple are explicitly required.
* Do not create connections inside initialization functions without closing them.
* Review DB setup code for unused instances.
* Add monitoring/tests to detect connection growth.
* Document the expected database lifecycle.

## Test

| Action                    | Expected                 |
| ------------------------- | ------------------------ |
| Start server              | ✔️ One stable connection |
| Restart dev server        | ✔️ No connection growth  |
| Run test suite repeatedly | ✔️ No resource leak      |
| Check initialization code | ✔️ Single shared client  |

---

_End of documentation._
