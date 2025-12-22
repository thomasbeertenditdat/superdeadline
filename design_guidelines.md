# Superdeadline Design Guidelines

## Design Philosophy
Superdeadline transforms chaos into calm. The interface should feel like an intelligent assistant—not a rigid todo manager. Every design decision should reduce cognitive load and make task capture feel effortless.

## Architecture Decisions

### Authentication
**Required**: Users need accounts to sync tasks across devices and receive server-driven notifications.
- **Primary Auth**: Email magic link via Supabase Auth (passwordless, friction-free)
- **No SSO needed for MVP**: Keep it simple; add later if users request
- **Auth Flow**:
  - Welcome screen with tagline: "Turn to-do chaos into done"
  - Single email input + "Get started" button
  - Check email screen with resend option
  - Push notification permission request immediately after first login
- **Account Management**: Settings screen with logout only (no delete account in V1)

### Navigation
**Tab Navigation** (3 tabs):
- **Input** (tab 1): Chat icon - where users capture tasks
- **Work** (tab 2, center): Checkmark icon - the main task list
- **Settings** (tab 3): Gear icon - minimal settings (check-in time, logout)

Position core action (Input/Chat) on the left as the entry point, with Work as the central focus.

### Screen Specifications

#### 1. Input (Chat) Screen
- **Purpose**: Frictionless task capture through conversational interface
- **Header**: Transparent, no title, no buttons
- **Layout**:
  - ScrollView with chat message bubbles (user messages right-aligned, system messages left-aligned)
  - Messages appear above the input composer
  - Input composer fixed at bottom with safe area inset
- **Components**:
  - Chat message bubbles (rounded, subtle background)
  - Text input with placeholder: "What needs to get done?"
  - Send button (only enabled when text is entered)
  - Microphone button (disabled, grey, with "Coming soon" tooltip)
- **Safe Area**: 
  - Top: insets.top + Spacing.xl (transparent header)
  - Bottom: tabBarHeight + Spacing.xl

#### 2. Work (Task List) Screen
- **Purpose**: See all tasks sorted by urgency; focus on doing, not organizing
- **Header**: Default navigation header, title: "Work", no buttons
- **Layout**:
  - Segmented control at top: All | Overdue | Due Soon | Later | Done
  - FlatList with task cards grouped by urgency
  - Pull-to-refresh enabled
  - Empty state: "Nothing here yet. Tap Input to add your first task."
- **Task Card Components**:
  - Title (bold, truncated at 2 lines)
  - Due date badge with color coding (red=overdue, orange=due soon, grey=later)
  - Tap card to navigate to Detail screen
- **Safe Area**:
  - Top: Spacing.xl (has header)
  - Bottom: tabBarHeight + Spacing.xl

#### 3. Detail (Task View) Screen
- **Purpose**: View task details and take action (Done, Snooze)
- **Header**: Default navigation header with back button (left), title: task title (truncated)
- **Layout**: ScrollView form with sections
- **Components**:
  - Task title (large, editable on tap - optional V1)
  - Due date section with calendar icon, shows if deadline was explicit/inferred/default
  - Next reminder section (grey text, shows next_reminder_at)
  - Action buttons at bottom (above safe area):
    - **Done button**: Full width, primary color, bold
    - **Snooze button**: Full width, secondary style, "Snooze..." opens bottom sheet with time options
- **Safe Area**:
  - Top: Spacing.xl (has header)
  - Bottom: insets.bottom + Spacing.xl (no tab bar on modal stack)

#### 4. Settings Screen
- **Purpose**: Minimal configuration
- **Header**: Default navigation header, title: "Settings"
- **Layout**: ScrollView with grouped sections
- **Components**:
  - Check-in time picker (for overdue reminders, default 20:30)
  - Logout button (destructive style)
- **Safe Area**: 
  - Top: Spacing.xl
  - Bottom: tabBarHeight + Spacing.xl

## Design System

### Color Palette
**Primary**: Calm, focused purple
- Primary: `#6366F1` (Indigo-500 - for CTA buttons, active states)
- Primary Dark: `#4F46E5` (pressed state)

**Urgency Colors**:
- Overdue Red: `#EF4444` (for overdue badges)
- Due Soon Orange: `#F59E0B` (for approaching deadlines)
- Later Grey: `#6B7280` (for future tasks)

**Neutral Palette**:
- Background: `#FFFFFF` (light mode) / `#000000` (dark mode)
- Surface: `#F9FAFB` (light) / `#1F2937` (dark) - for cards
- Border: `#E5E7EB` (light) / `#374151` (dark)
- Text Primary: `#111827` (light) / `#F9FAFB` (dark)
- Text Secondary: `#6B7280` (light) / `#9CA3AF` (dark)

### Typography
- **Font Family**: System default (San Francisco on iOS, Roboto on Android)
- **Scale**:
  - Title Large: 28pt, bold (screen titles)
  - Title: 20pt, semibold (task titles)
  - Body: 16pt, regular (task details, chat messages)
  - Caption: 14pt, regular (due dates, secondary info)
  - Small: 12pt, regular (timestamps, helper text)

### Spacing System
- `xs`: 4px
- `sm`: 8px
- `md`: 12px
- `lg`: 16px
- `xl`: 24px
- `2xl`: 32px

### Component Specifications

**Task Card**:
- Background: Surface color
- Border radius: 12px
- Padding: Spacing.lg
- Shadow: None (flat design to reduce visual noise)
- Pressed state: Slight opacity reduction (0.7)

**Chat Message Bubble**:
- User messages: Right-aligned, primary color background, white text
- System messages: Left-aligned, surface color background, text primary color
- Border radius: 18px
- Padding: Spacing.md horizontal, Spacing.sm vertical
- Max width: 80% of screen width

**Buttons**:
- Primary: Background = Primary, Text = White, Height = 48px, Border radius = 12px
- Secondary: Background = Surface, Text = Primary, Height = 48px, Border radius = 12px, Border = 1px solid Border color
- Pressed state for floating buttons: 
  - shadowOffset: {width: 0, height: 2}
  - shadowOpacity: 0.10
  - shadowRadius: 2

**Input Composer** (bottom of chat):
- Container: Surface background, border top = 1px Border color
- Text input: Height = 44px, Border radius = 22px, Background = slight grey tint, Padding = Spacing.md
- Send button: Circle, diameter = 36px, primary color when active, disabled grey when inactive

**Due Date Badges**:
- Small pill shape, border radius = 8px
- Padding: Spacing.xs horizontal, Spacing.xs vertical
- Font: Caption size, semibold
- Color coded: Overdue Red / Due Soon Orange / Later Grey background with white text

### Interaction Design
- All touchable elements have 0.7 opacity on press
- Swipe actions on task cards optional for V1
- Pull-to-refresh uses system default indicator
- Bottom sheet for Snooze options (1 hour, 4 hours, tomorrow, next week)
- Haptic feedback on task completion (success pattern on iOS)

### Accessibility
- Minimum touch target: 44x44 points
- Color contrast ratio: Minimum 4.5:1 for text
- Support Dynamic Type (iOS) and font scaling (Android)
- Voiceover labels for all interactive elements
- Reduce motion: Disable subtle animations if system setting enabled

### Critical Assets
**None required for MVP**. Use system icons exclusively:
- Tab icons from SF Symbols (iOS) / Material Icons (Android)
- Chat bubble, checkmark, gear, calendar, clock icons from @expo/vector-icons (Feather)