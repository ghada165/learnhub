import ChevronRight from '@mui/icons-material/ChevronRight';
import { Box, Button, Paper, Stack, Typography } from '@mui/material';
import type { ReactNode } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { tokens } from '../../theme/theme';

/** A card of things waiting for someone, with a count, a short list and a link to deal with them. */
export function AttentionCard({
  icon,
  title,
  count,
  empty,
  link,
  linkLabel,
  children,
}: {
  icon: ReactNode;
  title: string;
  count: number | undefined;
  empty: string;
  link: string;
  linkLabel: string;
  children: ReactNode;
}) {
  return (
    <Paper variant="outlined" component="section" aria-label={title} sx={{ p: { xs: 2, sm: 2.5 }, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
      <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center', mb: 1 }}>
        <Box aria-hidden sx={{ color: 'primary.main', display: 'inline-flex' }}>
          {icon}
        </Box>
        <Typography variant="h5" component="h2" sx={{ flex: 1 }}>
          {title}
        </Typography>
        {count !== undefined && count > 0 && (
          <Box
            sx={{ minWidth: 28, height: 28, px: 1, borderRadius: 14, display: 'grid', placeItems: 'center', bgcolor: tokens.saffron, color: '#1f1a00', fontWeight: 700, fontSize: '0.85rem' }}
          >
            {count}
          </Box>
        )}
      </Stack>
      {count === 0 ? (
        <Typography color="text.secondary" sx={{ flex: 1, py: 1 }}>
          {empty}
        </Typography>
      ) : (
        <Box component="ul" sx={{ listStyle: 'none', p: 0, m: 0, flex: 1, minWidth: 0 }}>
          {children}
        </Box>
      )}
      <Button {...(link.startsWith('#') ? { href: link } : { component: RouterLink, to: link })} endIcon={<ChevronRight />} sx={{ alignSelf: 'flex-start', mt: 1, ml: -1 }}>
        {linkLabel}
      </Button>
    </Paper>
  );
}
