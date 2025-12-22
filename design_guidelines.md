# Superdeadline Design Guidelines

## Brand Essence
- **Positioning**: Modern SaaS + AI-native aesthetic
- **Core feelings**: Clear, trustworthy, premium, effortless power
- **Visual style**: Dark surfaces with aurora accents, soft glows, clean hierarchy

## Color System

### Primary Brand Colors
- **Brand Blue 600** (Primary CTA): `#1079FC`
- **Brand Blue 700** (Pressed): `#0E67DD`
- **Brand Blue 500** (Light): `#0A96F8`

### Accent Colors
- **Indigo 600**: `#5A5CEE`
- **Violet 500**: `#A855F7`
- **Violet 700**: `#5C13A0`
- **Lavender 400**: `#9F5FF0`
- **Cyan 500**: `#00FFFF`
- **Cyan 600**: `#00B1FF`
- **Magenta 500**: `#DC6DDB`

### Urgency Colors
- **Overdue Red**: `#EF4444`
- **Due Soon Orange**: `#F59E0B`
- **Later Grey**: `#667085`
- **Success Green**: `#10B981`

### Dark Theme (Primary - AI-native look)
- **Background Root**: `#07060B`
- **Background Default**: `#0B0B12`
- **Background Secondary**: `#121124`
- **Border**: `rgba(255,255,255,0.10)`
- **Text Primary**: `rgba(255,255,255,0.92)`
- **Text Secondary**: `rgba(255,255,255,0.70)`
- **Text Subtle**: `rgba(255,255,255,0.50)`

### Light Theme
- **Background Root**: `#F4F5F8`
- **Background Default**: `#FFFFFF`
- **Surface**: `#FFFFFF`
- **Surface Secondary**: `#EFF2F7`
- **Border**: `#E5E6EA`
- **Text Primary**: `#2B2F38`
- **Text Ink**: `#09090C`
- **Text Secondary**: `#667085`

## Typography

### Font Family
- Primary: System default (SF Pro on iOS, Roboto on Android)
- Web fallback: Inter, system-ui, -apple-system

### Type Scale
- **Display L**: 44px, weight 700
- **H1**: 36px, weight 700
- **H2**: 28px, weight 700
- **H3**: 22px, weight 600
- **Body L**: 18px, weight 400
- **Body**: 16px, weight 400
- **Caption**: 14px, weight 400
- **Small/Micro**: 12px, weight 500
- **UI Label**: 14px, weight 500
- **Button**: 16px, weight 600

## Spacing System (8pt base)
- **xs**: 4px
- **sm**: 8px
- **md**: 12px
- **lg**: 16px
- **xl**: 24px
- **2xl**: 32px
- **3xl**: 40px
- **4xl**: 48px
- **5xl**: 64px

## Border Radius
- **xs**: 8px (chips, tags)
- **sm**: 12px (buttons, inputs)
- **md**: 16px (cards)
- **lg**: 24px (panels)
- **xl**: 32px (hero panels)
- **2xl**: 40px (modals)
- **command**: 48px (special elements)
- **full/pill**: 9999px (badges)

## Component Specifications

### Buttons
- **Primary**: Height 44px, radius 12px, bg `#1079FC`, text white, weight 600
- **Secondary**: Height 44px, radius 12px, bg surface, border 1px, text primary color
- **Pressed state**: opacity 0.8

### Cards
- Background: Surface color (dark: `#0B0B12`, light: `#FFFFFF`)
- Border: 1px solid border color
- Radius: 16px
- Padding: 24px

### Input Fields
- Height: 44px
- Radius: 24px (lg)
- Background: Input background color
- Border: 1px solid border color

### Badges/Tags
- Radius: full (9999px)
- Padding: 8px horizontal, 4px vertical
- Text: 12px, weight 600
- Background: Color with 20% opacity

### Task Cards
- Left urgency stripe: 4px width
- Padding: 16px
- Radius: 16px
- Border: 1px solid

## Screen Specifications

### Input (Chat) Screen
- Header: Hidden (headerShown: false)
- Top padding: insets.top + Spacing.xl
- Bottom: Input composer fixed above tab bar

### Work (Task List) Screen
- Header: Default with title "Work"
- Filter chips: Horizontal scroll at top
- Task cards: Sorted by urgency with color-coded stripes

### Task Detail Screen
- Header: Back button, task title (truncated)
- Hero section with urgency indicator
- Notes section with structured display
- Action buttons at bottom

### Settings Screen
- Header: Default with title "Settings"
- Grouped sections with icon bubbles
- Time picker expandable

## Safe Area Guidelines
- All screens MUST respect safe area insets
- Tab screens: Use tabBarHeight for bottom padding
- Modal screens: Use insets.bottom for bottom padding
- Input screens: Use KeyboardAvoidingView

## Interaction Patterns
- Press opacity: 0.8
- Haptic feedback on actions (success, impact)
- Pull-to-refresh with primary color indicator
