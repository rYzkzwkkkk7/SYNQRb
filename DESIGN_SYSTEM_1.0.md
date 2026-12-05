# SYNQR Design System 1.0

## Brand character
SYNQR is a premium, approachable business platform. The interface should feel reliable and clear before it feels futuristic. Use technology accents with restraint; avoid visual noise and unnecessary decoration.

## Color tokens
| Token | Value | Use |
|---|---|---|
| Brand blue | `#155EEF` | Primary actions, active states, links |
| Teal | `#12B8A6` | Success, secondary emphasis |
| Ink | `#101828` | Main text in light surfaces |
| Light | `#F5F8FF` | Light theme background |
| White | `#FFFFFF` | Light surfaces |
| Deep navy | `#020B2B` | Dark surfaces and brand hero |
| Electric blue | `#064BFF` | Limited promotional accents |
| Electric cyan | `#00CFFF` | Limited technology accents |

## Typography and microcopy
- Prefer short, specific headings.
- Describe user benefit rather than implementation details.
- Buttons use a verb and a concrete action: “Создать карточку”, “Выбрать время”, “Сохранить”.
- Errors explain what happened and how to recover.
- Notifications state the event, useful details and next step.
- Avoid hype, excessive capitals and decorative emoji in operational screens.

## Components
- Shared React primitives in `ui.tsx` carry semantic classes: `synqr-card`, `synqr-button`, `synqr-button--primary`, `synqr-button--secondary`, `synqr-button--danger`, `synqr-input`.
- Cards use a restrained border, soft shadow and 22px radius.
- Controls have a minimum 44px touch target and a visible focus ring.
- Primary actions use brand blue with a restrained teal transition; secondary actions use a quiet surface and border.
- Keep iconography consistent and use decorative glow only for brand moments.

## Themes and responsive behavior
- Both light and dark application themes use the same semantic tokens.
- Public business pages and the custom profile theme retain their existing scoped theme behavior.
- Mobile is first-class: compact spacing, readable labels, large touch targets and no horizontal overflow.
- Respect reduced-motion preferences.

## Six rollout stages
1. **Foundation:** shared brand tokens, light/dark theme values, type and accessibility defaults.
2. **Core components:** semantic cards, primary/secondary/danger buttons, form controls and focus states.
3. **Application shell and discovery:** navigation surfaces, mobile bottom navigation, footer, home hero and business catalog cards.
4. **Business page and booking:** preserve the public business page's own art direction while aligning booking actions and focus states.
5. **Workspaces:** CRM calendar/client/waitlist, business cabinet, SYNCORE and administrator surfaces use the shared radius, controls and interaction rules while retaining their feature-specific theme variables.
6. **Verification and release:** automated tests, TypeScript, Vite build and isolated preview review before production deployment.

## Implementation
- `design-system.css` is loaded after the existing stylesheet.
- Shared React primitives in `ui.tsx` carry semantic classes consumed by the stylesheet.
- CRM has a scoped root class so its calendar and client workspace can be styled without leaking into other screens.
- Existing feature behavior, database schema, authentication, bookings, payments and routing are not changed by this visual update.
- Production deployment is intentionally separate from this pull request.


## Approved desktop reference — 2026-12-05

The desktop reference supplied by the user is the visual source of truth for the wide-screen application.

### Composition
- Fixed left Sidebar with the SYNQR mark, role-aware navigation and a branded QR promo card at the bottom.
- Fixed horizontal Header to the right of the Sidebar. It contains the current section, a global search field, notifications and the active account/profile menu.
- Wide central work area. Each route keeps the same shell; only its heading and working content change.
- Desktop is designed independently for 1920×1080, 1600×900, 1440×900 and 1366×768. It must not be a stretched mobile layout.

### Visual language
- Primary desktop background: Deep Navy #020B2B with layered dark-blue gradients.
- Panels and tables: translucent dark glass surfaces, subtle blue gradients, thin electric-blue borders, soft depth shadows and restrained cyan/blue glow.
- Primary actions: blue gradient with white text, rounded corners and a soft blue shadow. Secondary actions: dark translucent surface with a fine blue border. Destructive actions use a restrained red accent.
- Tables are wide, horizontal and translucent, with muted blue header rows, fine dividers, readable row spacing and a soft hover state.
- Keep iconography consistent, typography crisp and content density appropriate to professional SaaS administration.
- Sidebar, Header, cards, buttons, tables, dropdowns and modal windows share the same tokens across every role and section.

### Seasonal layer
- Desktop snowfall is enabled by default and remains subtle behind working content.
- Users can disable snowfall and choose its intensity. Preferences persist between visits.
- Respect prefers-reduced-motion; do not force continuous animation for users who request reduced motion.

### Preservation
- Keep the existing mobile design and behavior independent from the desktop shell.
- This is a visual and layout system only. Preserve existing routes, features, business rules, database structure, authentication, permissions and server-side authorization.
- Every visible action must remain connected to a real existing action. Do not introduce fake buttons or mock operational data.
