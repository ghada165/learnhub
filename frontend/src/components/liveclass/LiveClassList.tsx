import VideocamOutlined from '@mui/icons-material/VideocamOutlined';
import { Box, Button, Chip, Paper, Stack, Typography } from '@mui/material';
import type { ReactNode } from 'react';
import type { LiveClass } from '../../api/liveClasses';
import { currentLocale } from '../../i18n';
import { tokens } from '../../theme/theme';

const when = (iso: string) =>
  new Date(iso).toLocaleString(currentLocale(), { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });

/**
 * Upcoming virtual classes: date, course, and "Rejoindre" from 15 minutes before the start (the room opens in a new tab).
 * {@code action} adds a control per session (the trainer's "Annuler").
 */
export function LiveClassList({ items, showCourse = true, action }: { items: LiveClass[]; showCourse?: boolean; action?: (c: LiveClass) => ReactNode }) {
  return (
    <Stack component="ul" spacing={1.5} sx={{ listStyle: 'none', m: 0, p: 0 }} data-testid="live-classes">
      {items.map((c) => {
        const day = new Date(c.startsAt);
        return (
          <Paper component="li" key={c.id} variant="outlined" sx={{ p: 2, display: 'flex', gap: 2, alignItems: { sm: 'center' }, flexDirection: { xs: 'column', sm: 'row' } }}>
            <Box
              aria-hidden
              sx={{ width: 64, flexShrink: 0, textAlign: 'center', borderRadius: 2, py: 0.75, bgcolor: c.live ? tokens.saffron : 'action.hover', color: c.live ? tokens.ink : 'text.primary' }}
            >
              <Typography sx={{ fontWeight: 700, fontSize: '1.5rem', lineHeight: 1.1 }}>{day.getDate()}</Typography>
              <Typography variant="body2" sx={{ textTransform: 'uppercase', fontWeight: 600 }}>
                {day.toLocaleDateString(currentLocale(), { month: 'short' })}
              </Typography>
            </Box>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
                <Typography sx={{ fontWeight: 600 }}>{c.title}</Typography>
                {c.live && <Chip size="small" label="En cours" sx={{ bgcolor: tokens.saffron, color: tokens.ink, fontWeight: 700 }} />}
              </Stack>
              <Typography variant="body2" color="text.secondary">
                {when(c.startsAt)} · {c.durationMinutes} min{showCourse ? ` · ${c.courseTitle}` : ''}
              </Typography>
              {c.description && (
                <Typography variant="body2" sx={{ mt: 0.5 }}>
                  {c.description}
                </Typography>
              )}
            </Box>
            <Stack direction="row" spacing={1} sx={{ flexShrink: 0, alignItems: 'center' }}>
              {action?.(c)}
              {c.joinable ? (
                <Button variant="contained" startIcon={<VideocamOutlined />} href={c.joinUrl} target="_blank" rel="noopener noreferrer" data-testid="join-live-class">
                  Rejoindre
                </Button>
              ) : (
                <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 160 }}>
                  Lien actif 15 min avant le début
                </Typography>
              )}
            </Stack>
          </Paper>
        );
      })}
    </Stack>
  );
}
