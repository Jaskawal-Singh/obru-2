# Obru

Build Obrу — Capture Once. Find Anytime.

Build a polished, production-quality MVP called Obru.

Product

Obru is a personal memory app.

Its core promise is:

Capture once. Find anytime.

Users can capture useful information from the real world using a photo or text. Obrу understands the content, extracts useful information, stores the original capture, and makes it searchable later using natural language.

The product should feel like an external memory, not a traditional notes app, contact manager, or file-storage app.

The central user experience is:

Capture → Understand → Remember → Find

1. Design & Brand

Brand name: Obru

Tagline:

Capture once. Find anytime.

Design the app to feel:

Minimal

Premium

Calm

Intelligent

Extremely easy to use

Consumer-focused

Fast

Do not make it look like an enterprise dashboard.

Use generous spacing, clean typography, subtle animations, rounded cards, and a simple visual hierarchy.

The interface should make the user understand the product within seconds.

Avoid unnecessary navigation and unnecessary settings.

2. Main App Structure

Create a simple mobile-first application with these primary areas:

Home

The home screen should immediately communicate that Obrу is a memory assistant.

Include:

Obrу logo/name

A prominent search field: “What are you looking for?”

Primary Capture button

Recent memories

A small section showing useful recent captures

The Capture button should be visually prominent.

3. Capture

Create a capture flow that allows the user to:

Take/upload a photo

Upload an image

Paste text

The MVP should prioritize images and text.

After capture:

Show the captured content.

Process it with AI.

Extract useful information.

Generate a concise summary.

Generate searchable keywords.

Store the original capture and the structured information.

Show a simple processing state such as:

“Remembering this…”

Do not expose technical AI terminology to the user.

4. AI Understanding

When Obrу receives a capture, the AI should determine what the content contains.

Examples:

Phone numbers

Names

Businesses

Addresses

Locations

Dates

Prices

Products

URLs

Emails

Events

Instructions

Notes

Other useful information

Do not assume every capture is a contact.

Obru should understand arbitrary useful information.

For example:

A photo of a service board might become:

Business: ABC Electricals
Category: Electrician
Phone: +91 XXXXX XXXXX
Location: Kakkanad
Summary: Local electrical repair service.

A photo of a restaurant poster might become:

Restaurant: Example Restaurant
Event: Live music
Date: Saturday
Time: 7 PM
Location: Kochi

A simple text capture should also be understood.

5. Memory Object

Every capture should become a searchable memory object.

Store:

Original capture

Capture type

Created timestamp

AI-generated title

Summary

Extracted entities

Keywords

Categories

Locations

Dates

Phone numbers

URLs

Emails

Any other structured information detected by the AI

Do not discard the original capture.

The original source should always remain accessible.

6. Search

The most important feature after capture is retrieval.

Create one natural-language search interface.

Users should be able to search conversationally.

Examples:

“What was that AC repair number I saved?”

“Find the restaurant poster I captured last week.”

“What was the name of that plumber near Kakkanad?”

“Show me the thing I saved about my bike service.”

“Which business had this phone number?”

Search should not depend only on exact keyword matching.

Use semantic similarity/vector search where available.

Combine semantic search with structured metadata such as:

dates

locations

names

phone numbers

categories

extracted entities

Rank results by relevance.

7. Search Results

Each result should show:

AI-generated title

Short summary

Relevant extracted information

Capture date

Original image thumbnail when available

When the user opens a result, show the complete memory.

Include the original capture prominently.

The user should always be able to see where the information came from.

8. AI Answer Layer

When appropriate, Obrу should answer the user's search directly instead of making them manually inspect results.

Example:

User:

“What was that AC guy's number?”

Obru:

“The AC repair contact you saved is ABC Cooling — +91 XXXXX XXXXX.”

Then show:

Source: captured 12 days ago

Allow the user to open the original memory.

If Obrу is uncertain, do not invent information.

Instead say something like:

“I found two possible matches.”

Then show both.

Never fabricate extracted information.

9. Memory Detail Screen

Create a clean detail page containing:

Title

Summary

Extracted information

Original image/content

Date captured

Categories

Searchable metadata

Actions:

Copy

Share

Edit

Delete

10. Home Experience

The home screen should become more useful as memories accumulate.

Show:

Search

Capture

Recent memories

Example:

“AC repair contact”

“Restaurant poster”

“Bike service details”

“Apartment maintenance number”

Keep this section simple.

11. Data Architecture

Create a clean backend architecture.

Users should have their own private memories.

A memory must belong to exactly one authenticated user.

Do not allow users to access another user's memories.

Create appropriate database tables/models for:

Users

Memories

Extracted entities

Search metadata

Use timestamps consistently.

Design the schema so future features can be added without rebuilding the entire database.

12. Authentication

Implement simple authentication.

Users should be able to:

Sign up

Log in

Log out

Keep authentication simple for the MVP.

13. AI Architecture

Keep the AI layer modular.

Do not hard-code AI behavior directly into UI components.

Create a clear service/function responsible for:

capture → AI processing → structured memory

And another responsible for:

query → retrieval → ranked memories → answer

The AI provider should be replaceable later.

Use environment variables for API keys.

Never expose API keys in client-side code.

14. Privacy

Treat memories as private user data.

Never display another user's memories.

Do not expose private memory data through public URLs.

Use secure database access rules.

15. Empty States

Design useful empty states.

First-time user:

Your memory starts here.

Capture something you don't want to forget.

Primary button:

Capture

Search empty state:

Nothing found yet.

Give the user a useful suggestion rather than showing an empty screen.

16. Error Handling

Handle:

Failed image upload

Unsupported files

AI processing failure

Empty captures

Search with no results

Network failure

Errors should be written in simple human language.

Do not show raw API errors.

17. MVP Constraints

Do NOT build these yet:

Social features

Collaboration

Complex folders

Gamification

Advanced settings

Subscription/billing

Complicated contact management

Calendar integration

Browser extension

Wearables

Complex voice assistant

Enterprise features

The MVP should prove one thing:

Can a person capture something once and reliably find it later?

Everything should support that loop.

18. UX Principle

The product should require almost no learning.

The ideal first-session experience:

User opens Obrу.

Sees Capture.

Captures something.

Obrу understands it.

User later searches naturally.

Obrу finds it.

That should feel almost magical.

Do not make users manually fill forms or organize information unless necessary.

19. Technical Quality

Build the application with:

Clean reusable components

Responsive mobile-first UI

Proper loading states

Proper error states

Secure authentication

Secure database access

Modular AI services

Environment variables for secrets

Clean separation between UI, data, search, and AI logic

Do not generate fake functionality where a real backend implementation is required.

If an external API is required but unavailable, create the correct integration structure and clearly isolate the missing configuration.

20. Final Product Feel

Obru should feel like:

“I don't need to remember this. Obrу will.”

The product should not feel like another notes app.

It should feel like a personal external memory that understands what the user captures and can bring it back when needed.

Primary brand:

Obrу

Primary tagline:

Capture once. Find anytime.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/4942d045-82cb-4ae7-8fbb-e6fc9c6a0d08).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
