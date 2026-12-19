import { BUILD_TYPE } from './globals';

// Safari needs horrible hacks to make sound play. The standard AudioContext
// play-on-click sets it to running but no sound comes unless you have already
// played an mp3...
let fake_audio_elem: HTMLAudioElement | null | undefined;
let setup_fake_audio_elem: () => boolean = () => false;
if (BUILD_TYPE != 'chrome' && BUILD_TYPE != 'edge' && navigator.userAgent.indexOf('Safari') != -1 && navigator.userAgent.indexOf('Chrome') == -1) {
    setup_fake_audio_elem = () => {
        if (!fake_audio_elem) {
            try {
                fake_audio_elem = document.createElement('audio');
                document.body.appendChild(fake_audio_elem);
                fake_audio_elem.src = 'silence.mp3';
            } catch (e) {
                // ignore errors such as 'Not Implemented' on some browsers'
            }
        }
        return true;
    };
}

export function setup_fake_audio() {
    setup_fake_audio_elem();
}

export function play_fake_audio() {
    if (!setup_fake_audio_elem()) return;

    fake_audio_elem?.play();

    // Try to remove it to stop it from displaying on the iphone lock
    // screen (unless audiocontext is running)
    setTimeout(() => {
        if (!fake_audio_elem)
            // may have been called multiple times
            return;
        fake_audio_elem!.pause();
        fake_audio_elem!.remove();
        fake_audio_elem = null;
    }, 50);
}
