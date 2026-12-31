import { mdiSwapHorizontal as _ImportExport, mdiDotsHorizontal as _Menu, mdiMonitor as _Present, mdiYoutube as _Video } from '@mdi/js';
import type { SvgIconProps } from '@mui/material/SvgIcon';
import SvgIcon from '@mui/material/SvgIcon';
const _genMDIIcon = (path: string, default_props: Partial<SvgIconProps> = {}) => {
    const fn = (props?: SvgIconProps) => (
        <SvgIcon {...default_props} {...props}>
            <path d={path} />
        </SvgIcon>
    );
    fn.displayName = 'Icon';
    return fn;
};

//export { default as ArrowDropDown } from '@mui/icons-material/ArrowDropDown';
export { default as Add, default as NewSong } from '@mui/icons-material/Add';
export { default as Back, default as ScrollLeft } from '@mui/icons-material/ArrowBack';
export { default as ScrollDown } from '@mui/icons-material/ArrowDownward';
export { default as ScrollRight } from '@mui/icons-material/ArrowForward';
export { default as ScrollUp } from '@mui/icons-material/ArrowUpward';
export { default as CastConnected } from '@mui/icons-material/CastConnected';
export { default as Copied } from '@mui/icons-material/Check';
export { default as Clear } from '@mui/icons-material/Clear';
export { default as BlankScreen, default as Close } from '@mui/icons-material/Close';
export { default as Download } from '@mui/icons-material/CloudDownload';
export { default as Upload } from '@mui/icons-material/CloudUpload';
export { default as Delete } from '@mui/icons-material/Delete';
export { default as Drag } from '@mui/icons-material/DragIndicator';
export { default as EditSong, default as Rename } from '@mui/icons-material/Edit';
export { default as Mail, default as ShareEmail } from '@mui/icons-material/Email';
export { default as ExitPresent, default as ExitSet } from '@mui/icons-material/ExitToApp';
export { default as ExpandLess } from '@mui/icons-material/ExpandLess';
export { default as ExpandMore } from '@mui/icons-material/ExpandMore';
export { default as Feedback } from '@mui/icons-material/Feedback';
export { default as Copy } from '@mui/icons-material/FileCopy';
export { default as PresentFullScreen } from '@mui/icons-material/Fullscreen';
export { default as Headphones } from '@mui/icons-material/Headphones';
export { default as Help } from '@mui/icons-material/HelpOutlined';
export { default as Image } from '@mui/icons-material/Image';
export { default as Details } from '@mui/icons-material/Info';
export { default as Language } from '@mui/icons-material/Language';
export { default as Link } from '@mui/icons-material/Link';
export { default as Tag } from '@mui/icons-material/LocalOffer';
export { default as ShareSMS } from '@mui/icons-material/Message';
export { default as Palette } from '@mui/icons-material/Palette';
export { default as Pause } from '@mui/icons-material/Pause';
export { default as Play } from '@mui/icons-material/PlayArrow';
export { default as AddToSet } from '@mui/icons-material/PlaylistAdd';
export { default as Set } from '@mui/icons-material/PlaylistPlay';
export { default as Print } from '@mui/icons-material/Print';
export { default as SetList } from '@mui/icons-material/QueueMusic';
export { default as ReloadSong } from '@mui/icons-material/Refresh';
export { default as Remove } from '@mui/icons-material/Remove';
export { default as RestartAlt } from '@mui/icons-material/RestartAlt';
export { default as LiveSet } from '@mui/icons-material/RssFeed';
export { default as PresentCast } from '@mui/icons-material/ScreenShare';
export { default as List, default as Search } from '@mui/icons-material/Search';
export { default as Send } from '@mui/icons-material/Send';
export { default as Settings } from '@mui/icons-material/Settings';
export { default as Share } from '@mui/icons-material/Share';
export { default as Shuffle } from '@mui/icons-material/Shuffle';
export { default as SkipNext } from '@mui/icons-material/SkipNext';
export { default as SkipPrevious } from '@mui/icons-material/SkipPrevious';
export { default as Storage } from '@mui/icons-material/Storage';
export { default as SwapSec } from '@mui/icons-material/SwapHorizontalCircle';
export { default as Tune } from '@mui/icons-material/Tune';
export { default as VerticalAlignCenter } from '@mui/icons-material/VerticalAlignCenter';
export { default as VerticalAlignTop } from '@mui/icons-material/VerticalAlignTop';
export { default as UnblankScreen } from '@mui/icons-material/Videocam';
export { default as ZoomIn } from '@mui/icons-material/ZoomIn';
export { default as ZoomOut } from '@mui/icons-material/ZoomOut';
export const Video = _genMDIIcon(_Video);
export const Present = _genMDIIcon(_Present);
export const ImportExport = _genMDIIcon(_ImportExport);
export const Menu = _genMDIIcon(_Menu);

// Shares
import { mdiFacebook as _ShareFacebook, mdiWhatsapp as _ShareWhatsApp } from '@mdi/js';
export const ShareWhatsApp = _genMDIIcon(_ShareWhatsApp);
export const ShareFacebook = _genMDIIcon(_ShareFacebook);
export const ShareVK = _genMDIIcon(
    'M503.95 704.03h39.27c0 0 11.85-1.31 17.92-7.83 5.57-6 5.39-17.25 5.39-17.25s-.76-52.69 23.69-60.45c24.11-7.65 55.07 50.92 87.88 73.45 24.81 17.04 43.66 13.31 43.66 13.31h87.74c0 0 45.89-2.83 24.13-38.92-1.78-2.95-12.68-26.69-65.24-75.48-55.02-51.06-47.64-42.8 18.63-131.13 40.36-53.79 56.49-86.63 51.45-100.69-4.81-13.4-34.49-9.86-34.49-9.86h-98.79c0 0-7.33-1-12.76 2.25-5.31 3.18-8.72 10.6-8.72 10.6s-15.64 41.62-36.49 77.02c-43.99 74.7-61.58 78.65-68.77 74-16.73-10.81-12.55-43.42-12.55-66.59 0-72.39 10.98-102.57-21.38-110.38-10.74-2.6-18.65-4.31-46.11-4.59-35.25-.36-65.08.11-81.97 8.38-11.24 5.51-19.91 17.77-14.63 18.48 6.53.87 21.32 3.99 29.16 14.65 10.12 13.78 9.76 44.7 9.76 44.7s5.82 85.22-13.58 95.8c-13.32 7.26-31.58-7.56-70.8-75.33-20.09-34.71-35.27-73.08-35.27-73.08s-2.92-7.17-8.14-11.01c-6.33-4.65-15.17-6.12-15.17-6.12h-93.88c0 0-14.09.39-19.27 6.52-4.6 5.46-.37 16.72-.37 16.72s73.49 171.94 156.71 258.59c76.32 79.46 162.96 74.24 162.96 74.24',
    { viewBox: '0 0 1024 1024' },
);

// Symbols
import {
    mdiMicrophoneOff as _MicrophoneOff,
    mdiSpeedometer as _Speedometer,
    mdiMicrophone as _SymbolHasMP3,
    mdiMusicClefTreble as _SymbolHasSheet,
} from '@mdi/js';

export { default as SymbolFavourite } from '@mui/icons-material/Favorite';
export { default as SymbolNotFavourite } from '@mui/icons-material/FavoriteBorder';
export const SymbolHasMP3 = _genMDIIcon(_SymbolHasMP3);
export const SymbolHasSheet = _genMDIIcon(_SymbolHasSheet);
export const Tuner = _genMDIIcon(_Speedometer);
export const Microphone = _genMDIIcon(_SymbolHasMP3);
export const MicrophoneOff = _genMDIIcon(_MicrophoneOff);
/*
export const SymbolHasSheet = _genMDIIcon(
    "M8.33884 12.6392C8.29569 12.4416 8.23251 12.249 8.15025 12.0642C8.07354 11.8827 7.97982 11.7088 7.87034 11.5449C7.45815 10.9014 6.82756 10.4281 6.09443 10.2122C5.91824 10.1626 5.73746 10.1312 5.55489 10.1183C5.37702 10.1073 5.19848 10.1147 5.02212 10.1403C4.97561 10.1454 4.92994 10.1538 4.88428 10.1631C4.83072 9.60498 4.78251 9.03895 4.73967 8.46502C5.27825 7.93718 5.76635 7.36018 6.1976 6.74154C6.50534 6.30053 6.74535 5.81595 6.90966 5.3039C6.98931 5.04298 7.04591 4.77557 7.07879 4.50475C7.0957 4.36944 7.10501 4.24343 7.11515 4.1039L7.12277 3.92546V3.72673C7.13002 3.20993 7.07235 2.69427 6.9511 2.19184C6.83319 1.67199 6.62048 1.17833 6.32361 0.735595C6.2425 0.618073 6.15078 0.50824 6.04961 0.407475C5.93995 0.293858 5.81327 0.197996 5.67413 0.12333C5.59322 0.0800486 5.5067 0.0481745 5.41705 0.0286145C5.36674 0.0175402 5.31548 0.0113102 5.26398 0.0100098C5.24538 0.0100098 5.25045 0.0100098 5.21155 0.0100098H5.18956C5.15576 0.0127253 5.12215 0.0175266 5.08893 0.0243862C4.98021 0.0494664 4.87849 0.0985914 4.79125 0.16815C4.72035 0.22353 4.6577 0.28874 4.60521 0.361808C4.44938 0.59306 4.33757 0.851081 4.27539 1.12291C4.21478 1.36399 4.16903 1.60857 4.1384 1.85526C4.03735 2.79825 4.00456 3.74731 4.0403 4.69502C4.0589 5.51109 4.10203 6.31448 4.15869 7.10518C3.87878 7.40201 3.58956 7.69715 3.30372 7.98975C3.13459 8.15889 2.9756 8.31872 2.809 8.49715C2.64241 8.67559 2.47073 8.86417 2.31006 9.05952C1.99296 9.44753 1.71587 9.86657 1.48299 10.3103C1.24866 10.7515 1.07025 11.2202 0.951911 11.7056C0.831734 12.1883 0.785823 12.6865 0.815758 13.183C0.819986 13.3056 0.838591 13.4291 0.852122 13.5509C0.865652 13.6727 0.891023 13.7944 0.925695 13.9128C0.984089 14.1507 1.06684 14.382 1.17263 14.6029C1.37794 15.0375 1.67856 15.4202 2.05213 15.7226L2.19082 15.8308L2.33458 15.9272C2.42761 15.994 2.53839 16.049 2.63818 16.1065L2.78194 16.175L2.86228 16.213L2.93924 16.2435L3.09315 16.3061L3.25044 16.361C3.66435 16.5024 4.097 16.5814 4.53417 16.5953C4.83186 16.6045 5.1297 16.583 5.42297 16.531C5.45426 16.7323 5.4847 16.9327 5.51346 17.1298C5.56589 17.4824 5.60479 17.8291 5.63439 18.1682C5.66628 18.497 5.6787 18.8274 5.6716 19.1577C5.66766 19.3144 5.65496 19.4708 5.63354 19.6262C5.62762 19.6625 5.62339 19.7057 5.61663 19.737L5.59295 19.852C5.57542 19.9218 5.55425 19.9907 5.52952 20.0583C5.43579 20.3223 5.28107 20.5605 5.07794 20.7534C4.88946 20.9288 4.66098 21.0553 4.41239 21.1222L4.32275 21.1416L4.29992 21.1467H4.29231H4.28047L4.23057 21.1535C4.1723 21.1618 4.11354 21.1663 4.05467 21.167C3.83041 21.1752 3.60743 21.1297 3.40435 21.0342C3.31329 20.9882 3.22811 20.9315 3.15065 20.8651C3.01681 20.7482 2.91837 20.5961 2.86651 20.4262C2.84371 20.3504 2.83092 20.2719 2.82845 20.1928C2.82634 20.155 2.82634 20.1172 2.82845 20.0795L2.83353 20.0236C2.83353 20.0397 2.83353 20.0236 2.83353 20.0236V19.9966V19.9611C2.84352 19.898 2.85822 19.8358 2.8775 19.775C2.89671 19.7186 2.92076 19.664 2.94938 19.6118C2.98045 19.5567 3.01918 19.5063 3.06439 19.4621C3.2006 19.5615 3.36168 19.6212 3.52976 19.6346C3.69783 19.648 3.86633 19.6145 4.01656 19.538C4.16679 19.4614 4.29286 19.3447 4.3808 19.2009C4.46873 19.057 4.51509 18.8916 4.51472 18.723C4.51725 18.479 4.42382 18.2438 4.25456 18.0681C4.0853 17.8923 3.85376 17.7901 3.60985 17.7835C3.40942 17.7757 3.20974 17.8121 3.0249 17.89C2.84006 17.9679 2.67456 18.0854 2.54008 18.2342C2.24649 18.5417 2.05688 18.9337 1.998 19.3547C1.9824 19.4648 1.97618 19.5759 1.9794 19.6871C1.98303 19.8056 1.99547 19.9238 2.01661 20.0406C2.0698 20.2791 2.16455 20.5063 2.29653 20.712C2.44295 20.9353 2.63849 21.1222 2.8682 21.2583C2.98458 21.3296 3.10926 21.3864 3.23945 21.4274C3.37071 21.4723 3.50658 21.5024 3.64452 21.5171C3.78497 21.5328 3.92663 21.5342 4.06736 21.5213C4.14041 21.5148 4.21299 21.5037 4.2847 21.4883L4.33375 21.4773L4.3625 21.4706L4.38871 21.463L4.49611 21.4325C4.63962 21.3846 4.77745 21.3211 4.90711 21.2431C5.03833 21.16 5.15999 21.0627 5.2699 20.953C5.49551 20.7222 5.66581 20.4431 5.768 20.137C5.7936 20.0575 5.81505 19.9768 5.83227 19.8951L5.85257 19.7784C5.86103 19.7319 5.86272 19.6938 5.86864 19.6541C5.88714 19.4901 5.89674 19.3252 5.89739 19.1602C5.90585 18.4955 5.82297 17.8071 5.73502 17.0976C5.70796 16.8941 5.67977 16.6883 5.65045 16.4803C6.11352 16.3745 6.55378 16.1863 6.95025 15.9247C7.30322 15.6905 7.60997 15.3932 7.85512 15.0477C7.97704 14.8749 8.0805 14.6899 8.16379 14.4955C8.20584 14.3982 8.24281 14.2989 8.27457 14.1978C8.29233 14.1496 8.30417 14.0904 8.31939 14.0363C8.33461 13.9822 8.3473 13.9221 8.35406 13.8832L8.38112 13.7513L8.40142 13.5762C8.41181 13.4703 8.41548 13.3638 8.41241 13.2574C8.4108 13.0493 8.38612 12.842 8.33884 12.6392ZM5.23354 0.716144H5.22593C5.23185 0.714453 5.23608 0.713607 5.23354 0.716144ZM4.57307 4.68826C4.57307 4.23159 4.58576 3.77324 4.61113 3.31573C4.63325 2.8597 4.6821 2.40536 4.75743 1.95505C4.79455 1.73602 4.84482 1.51942 4.90796 1.30642C4.95807 1.11935 5.04049 0.942483 5.15151 0.783798C5.1706 0.756637 5.1958 0.734334 5.22508 0.718681H5.24284C5.21832 0.718681 5.23861 0.718681 5.23438 0.718681C5.24223 0.719578 5.24992 0.721571 5.25722 0.724601C5.28226 0.733117 5.30613 0.744767 5.32825 0.759273C5.47089 0.862764 5.58684 0.998717 5.66652 1.15589C5.85743 1.53343 5.97481 1.94382 6.0124 2.3652C6.05526 2.80183 6.05752 3.24148 6.01917 3.67853L6.00394 3.83751L5.98365 4.0151C5.96927 4.1132 5.95405 4.22398 5.93375 4.32462C5.89469 4.52511 5.8381 4.72178 5.76462 4.91236C5.60761 5.29856 5.39601 5.66025 5.13629 5.98636C4.9773 6.19186 4.80478 6.39482 4.62888 6.59609C4.5959 5.96606 4.57476 5.32927 4.57307 4.68826ZM4.54685 16.1936C4.35127 16.188 4.15658 16.165 3.96503 16.1251C3.77012 16.0857 3.5791 16.0291 3.39421 15.956L3.2589 15.9035L3.1219 15.8401L3.05425 15.808L2.99167 15.7741L2.85213 15.6972C2.68581 15.5959 2.53099 15.4768 2.3904 15.342C2.2481 15.2069 2.12388 15.054 2.02084 14.887C1.91524 14.7214 1.83006 14.5437 1.76714 14.3576C1.70229 14.1708 1.65972 13.9769 1.64029 13.7801C1.62506 13.6828 1.62676 13.5813 1.61999 13.4832C1.61322 13.3851 1.61999 13.2828 1.63098 13.183C1.69187 12.3779 2.0276 11.5932 2.48934 10.8921C2.72666 10.5383 2.99222 10.2043 3.28342 9.89336C3.42972 9.73522 3.5811 9.5813 3.74093 9.43416L4.24833 8.95551L4.3126 8.89208C4.35827 9.36397 4.40788 9.83021 4.46144 10.2908L4.41916 10.3086L4.30838 10.3568C4.23903 10.3915 4.17053 10.4236 4.10457 10.4616C3.618 10.7333 3.22524 11.1461 2.97814 11.6456C2.78792 12.0353 2.70224 12.4678 2.72951 12.9006C2.74434 13.2141 2.83926 13.5187 3.0052 13.7851C3.10492 13.945 3.24375 14.0769 3.40858 14.1682L3.48046 14.2054L3.53374 14.224L3.57687 14.2393C3.57687 14.2393 3.56588 14.2283 3.54558 14.2054C3.5148 14.1742 3.48652 14.1405 3.46101 14.1048C3.36807 13.9737 3.30407 13.8244 3.27328 13.6667C3.22606 13.4248 3.23212 13.1755 3.29103 12.9361C3.36273 12.6256 3.50157 12.3347 3.6978 12.0836C3.93029 11.7901 4.23637 11.5634 4.58491 11.4266L4.60098 11.4198C4.65341 11.8071 4.70753 12.1893 4.77011 12.5665C4.89273 13.3784 5.02381 14.1665 5.15743 14.9268C5.22283 15.3073 5.28682 15.6808 5.3494 16.0473C5.3494 16.0693 5.35616 16.0896 5.35954 16.1107C5.0937 16.1753 4.82026 16.2032 4.54685 16.1936ZM7.41621 13.7767C7.40304 14.0992 7.32407 14.4155 7.18417 14.7064C7.04427 14.9972 6.84639 15.2564 6.60268 15.468C6.31012 15.7277 5.96646 15.9233 5.59379 16.0422C5.44242 14.9242 5.28174 13.7462 5.13713 12.5149C5.09147 12.1203 5.04693 11.7177 5.00352 11.3073H5.01028C5.0582 11.3 5.10647 11.2952 5.15489 11.2929C5.35575 11.2841 5.55651 11.3128 5.74686 11.3775C6.19974 11.5462 6.59336 11.8437 6.87921 12.2333C7.04369 12.4485 7.17561 12.6867 7.27076 12.9403C7.32009 13.0705 7.35717 13.2049 7.38154 13.342C7.39592 13.4113 7.40099 13.4807 7.4086 13.5509V13.6042V13.6304V13.6439C7.4086 13.6634 7.4086 13.6321 7.4086 13.6439L7.41621 13.7767Z"
);*/
export { default as SymbolOriginal } from '@mui/icons-material/Flag';
export { default as SymbolStar } from '@mui/icons-material/Star';
export { default as SymbolStarBorder } from '@mui/icons-material/StarBorder';
export const SymbolHasChord = _genMDIIcon(
    'm15.731 1.8641c-0.19448-0.00782-0.37619-0.00323-0.49243 0.067491-0.02274 6.7338-0.05507 13.468-0.07249 20.202 2.2254 0.02523 4.7354 0.0058 6.4941-1.5673 1.1004-0.98433 1.7399-2.6171 1.1548-4.0445-0.8991-2.1191-3.9037-2.4206-5.5843-1.0849-0.59147 0.36497-1.1638 1.6499-0.99737 0.37495 0.02206-4.647 0.04293-9.2937 0.06499-13.941-0.16625 0.020517-0.37294 3.217e-4 -0.56742-0.0075zm-7.759 7.0166v3.407h-3.0321v-2.4622h-1.1348v2.4622h-2.8421v1.1373h2.8421v2.8421h-2.8421v1.1373h2.8421v3.4095h1.1348v-3.4095h3.0321v2.4622h1.1348v-2.4622h2.8421v-1.1373h-2.8421v-2.8396l2.8421-0.0026v-1.1372h-2.8421v-3.407zm-3.0321 4.5444h3.0321v2.8421h-3.0321zm14.653 2.3397c0.9364-0.02594 1.874 0.37587 2.2097 1.2948 0.45114 1.4437-0.72701 2.8731-2.0022 3.3895-1.1039 0.45262-2.3122 0.5674-3.4945 0.58992 0.06983-1.6831 0.22848-3.7246 1.7348-4.7844 0.43106-0.30524 0.99045-0.47437 1.5523-0.48994z',
);

// issue per https://github.com/mui-org/material-ui/issues/17425
import _Prev from '@mui/icons-material/ArrowBackIos';
import _Next from '@mui/icons-material/ArrowForwardIos';
export const Prev = () => <_Prev className="icon-prev" style={{ transform: 'translateX(5px)' }} />;
export const ListHide = Prev;
export const Next = () => <_Next className="icon-next" />;
export const ListShow = Next;

export const _logo_width = 24;
export const _logo_height = 11.632;
export const Logo = _genMDIIcon(
    'm2.4345 1.77e-4 -2.4345 2.2581 9.7162 9.2306 2.5007-2.3188-9.7824-9.1701zm9.7824 9.1701 2.2932 2.4621c3.1633-3.0913 6.3266-6.1826 9.4899-9.2739l-2.2681-2.3583c-3.1718 3.0567-6.3433 6.1134-9.5151 9.1701zm-2.3673-8.6614-1.8734 1.7414 4.1495 4.4696 4.2511-3.9637-1.881-2.0271-2.3714 2.2057-2.2747-2.4259z',
    { viewBox: `0 0 ${_logo_width} ${_logo_height}` },
);
