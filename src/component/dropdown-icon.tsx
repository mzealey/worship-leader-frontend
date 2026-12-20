import * as Icon from './icons';

export function DropDownIcon({ icon: SelectedIcon = Icon.ExpandLess, collapsed }: { icon?: React.ElementType; collapsed: boolean }) {
    return <SelectedIcon style={{ transition: 'transform 500ms linear', transform: `rotateX(${collapsed ? 180 : 0}deg)` }} />;
}
