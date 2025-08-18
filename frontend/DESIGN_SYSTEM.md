# social Design System

A modern, professional, and colorful design system for the  social network platform.

## 🎨 Color Palette

### Primary Colors
- **Primary 50-950**: Blue gradient from light to dark
- **Secondary 50-950**: Purple gradient from light to dark
- **Success 50-900**: Green gradient for success states
- **Warning 50-900**: Yellow/Orange gradient for warnings
- **Error 50-900**: Red gradient for errors

### Accent Colors
- **Blue**: #3b82f6 - Primary actions
- **Purple**: #8b5cf6 - Secondary actions
- **Green**: #10b981 - Success states
- **Yellow**: #f59e0b - Warning states
- **Red**: #ef4444 - Error states
- **Pink**: #ec4899 - Special highlights
- **Indigo**: #6366f1 - Alternative primary
- **Teal**: #14b8a6 - Alternative secondary

### Neutral Colors
- **Neutral 50-950**: Gray scale with modern tints
- **White**: Pure white for backgrounds
- **Transparent**: Various opacity levels

## 🔤 Typography

### Font Families
- **Inter**: Primary sans-serif font for body text
- **Poppins**: Display font for headings and titles
- **JetBrains Mono**: Monospace font for code

### Font Sizes
- **xs**: 0.75rem (12px)
- **sm**: 0.875rem (14px)
- **base**: 1rem (16px)
- **lg**: 1.125rem (18px)
- **xl**: 1.25rem (20px)
- **2xl**: 1.5rem (24px)
- **3xl**: 1.875rem (30px)
- **4xl**: 2.25rem (36px)
- **5xl**: 3rem (48px)
- **6xl**: 3.75rem (60px)

### Responsive Typography
- **text-responsive**: Scales from base to xl
- **heading-responsive**: Scales from 2xl to 5xl

## 🎭 Components

### Button System

#### Base Button Classes
- **btn**: Base button with modern styling
- **btn-sm**: Small button variant
- **btn-lg**: Large button variant

#### Button Variants
- **btn-primary**: Primary action button (blue gradient)
- **btn-secondary**: Secondary action button (purple gradient)
- **btn-success**: Success action button (green gradient)
- **btn-warning**: Warning action button (yellow gradient)
- **btn-error**: Error action button (red gradient)
- **btn-outline**: Outlined button with hover effects
- **btn-ghost**: Minimal button with hover effects

#### Button Features
- Hover scale effects (105%)
- Active scale effects (95%)
- Focus rings with offset
- Smooth transitions (300ms)
- Disabled states

### Input System

#### Base Input
- **input**: Modern input with backdrop blur
- **input-error**: Error state styling
- **input-success**: Success state styling

#### Input Features
- Backdrop blur effects
- Focus rings with primary color
- Hover border transitions
- Rounded corners (xl)
- Smooth transitions (300ms)

### Card System

#### Card Variants
- **card**: Base card with glass effect
- **card-hover**: Hover effects with lift
- **card-glass**: Transparent glass effect
- **card-gradient**: Gradient background

#### Card Features
- Backdrop blur effects
- Soft shadows
- Hover animations
- Border transparency
- Smooth transitions

### Navigation

#### Navigation Links
- **nav-link**: Base navigation link
- **nav-link-active**: Active state styling

#### Features
- Hover effects
- Active state indicators
- Smooth transitions
- Rounded corners

### Badge System

#### Badge Variants
- **badge**: Base badge
- **badge-primary**: Primary color badge
- **badge-secondary**: Secondary color badge
- **badge-success**: Success color badge
- **badge-warning**: Warning color badge
- **badge-error**: Error color badge

### Avatar System

#### Avatar Sizes
- **avatar-sm**: 32px (w-8 h-8)
- **avatar-md**: 48px (w-12 h-12)
- **avatar-lg**: 64px (w-16 h-16)
- **avatar-xl**: 96px (w-24 h-24)

#### Avatar Features
- Rounded corners
- Border styling
- Shadow effects
- Hover animations

### Status Indicators

#### Status Types
- **status-online**: Green dot for online users
- **status-offline**: Gray dot for offline users
- **status-away**: Yellow dot for away users

### Loading States

#### Loading Components
- **loading-spinner**: Circular loading spinner
- **loading-dots**: Animated dots loading

### Form Elements

#### Form Components
- **form-group**: Form field container
- **form-label**: Form field label
- **form-error**: Error message styling
- **form-help**: Help text styling

## 🎬 Animations

### Animation Classes
- **animate-fade-in**: Fade in effect (500ms)
- **animate-slide-up**: Slide up effect (300ms)
- **animate-slide-down**: Slide down effect (300ms)
- **animate-scale-in**: Scale in effect (200ms)
- **animate-float**: Floating animation (3s loop)

### Keyframe Animations
- **fadeIn**: Opacity transition
- **slideUp**: Transform Y transition
- **slideDown**: Transform Y transition (reverse)
- **scaleIn**: Scale transform
- **bounceGentle**: Gentle bounce effect
- **pulseGentle**: Gentle pulse effect
- **float**: Floating motion

## 🌟 Special Effects

### Glow Effects
- **glow**: Soft glow shadow
- **glow-lg**: Large glow shadow

### Backdrop Effects
- **backdrop-blur-custom**: Custom backdrop blur
- **backdrop-blur-xs**: Extra small blur

### Interactive Elements
- **interactive**: Hover scale effects
- **hover-lift**: Hover lift animation

## 📱 Layout Utilities

### Container Classes
- **container-custom**: Responsive container with max width
- **section-padding**: Standard section padding
- **grid-responsive**: Responsive grid system

### Spacing
- **18**: 4.5rem (72px)
- **88**: 22rem (352px)
- **128**: 32rem (512px)

### Border Radius
- **4xl**: 2rem (32px)
- **5xl**: 2.5rem (40px)

## 🎨 Gradient Text

### Text Effects
- **gradient-text**: Primary to secondary gradient
- **gradient-text-secondary**: Secondary to primary gradient

## 🔧 Usage Examples

### Creating a Button
```html
<button class="btn btn-primary">
  Click me
</button>
```

### Creating a Card
```html
<div class="card card-hover p-6">
  <h3 class="gradient-text">Card Title</h3>
  <p>Card content goes here</p>
</div>
```

### Creating an Input
```html
<div class="form-group">
  <label class="form-label">Email</label>
  <input type="email" class="input" placeholder="Enter your email" />
</div>
```

### Creating a Badge
```html
<span class="badge badge-success">Success</span>
```

### Creating an Avatar
```html
<img src="avatar.jpg" class="avatar avatar-md" alt="User avatar" />
```

## 🚀 Best Practices

### Color Usage
- Use primary colors for main actions
- Use secondary colors for secondary actions
- Use success/warning/error colors appropriately
- Maintain sufficient contrast ratios

### Animation Usage
- Use animations sparingly for emphasis
- Keep animations under 500ms for responsiveness
- Use easing functions for natural motion
- Provide reduced motion alternatives

### Component Consistency
- Use consistent spacing and sizing
- Maintain consistent border radius
- Apply consistent shadow effects
- Use consistent transition durations

### Accessibility
- Ensure sufficient color contrast
- Provide focus indicators
- Use semantic HTML elements
- Include proper ARIA labels

## 🎯 Design Principles

1. **Modern & Professional**: Clean, contemporary design
2. **Colorful & Engaging**: Vibrant color palette for user engagement
3. **Accessible**: High contrast and clear visual hierarchy
4. **Responsive**: Mobile-first design approach
5. **Consistent**: Unified design language across components
6. **Interactive**: Engaging hover and focus states
7. **Performance**: Optimized animations and transitions

## 🔄 Version History

- **v1.0**: Initial design system implementation
- **v2.0**: Enhanced color palette and component system
- **v3.0**: Added animations and special effects
- **v4.0**: Comprehensive component library and documentation

---

*This design system is continuously evolving. For questions or suggestions, please refer to the development team.*
