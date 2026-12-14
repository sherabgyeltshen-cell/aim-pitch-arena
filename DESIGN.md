# AIM Pitch Arena — design notes

Direction: calm, iOS-native, professional. Colour comes from the content (the Siri orb, scores, the winner reveal), not from the background.

## Background
| Token | Light | Dark | Role |
|---|---|---|---|
| `--bg` | `#f4f5f8` | `#0a0c11` | Page base |
| `--bg-top` | `#eef1f7` | `#0e121b` | Top of the vertical fade |
| `--bg-glow` | blue 13% | blue 20% | One soft light from top centre |
| `--bg-glow2` | teal 8% | sky 7% | Faint balance light, bottom right |
| `--bg-dot` | slate 7% | white 6% | 22px dot grid, fades out below the header |

Rules: one brand hue in the background (iOS blue), no multi-colour blobs, nothing animated behind content. The grid is texture only and must stay barely visible.

## Colour
- Primary `--blue` (#007aff / #0a84ff): primary buttons, links, focus rings.
- Neutrals `--ink`, `--mute`, `--fill`, `--sep`: text, secondary text, fields, hairlines.
- Accent colours (purple, pink, orange, green) only inside the orb, score bars and the reveal.

## Type
System font (SF Pro) with Inter as fallback. Body 17px / 1.47. Headings 700, tight tracking (-0.025em).

## Shape and depth
Cards: 24px radius, frosted glass, 0.5px hairline, one soft shadow. Buttons and chips: fully rounded. Fields: 12px radius.
