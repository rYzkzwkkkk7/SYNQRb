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

## Implementation
- `design-system.css` is loaded after the existing stylesheet so shared tokens and semantic primitives are available across the app.
- Existing feature behavior, database schema, authentication and routing are not changed by this visual update.
