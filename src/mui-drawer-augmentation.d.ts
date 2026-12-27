// MUI types the Drawer transition slot as generic TransitionProps even though
// the default slot is Slide, which also accepts a direction.
import '@mui/material/Drawer';

declare module '@mui/material/Drawer' {
    interface DrawerTransitionSlotPropsOverrides {
        direction?: 'left' | 'right' | 'up' | 'down';
    }
}
