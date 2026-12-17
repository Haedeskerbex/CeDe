import android.os.SystemClock;
import android.view.InputDevice;
import android.view.InputEvent;
import android.view.KeyCharacterMap;
import android.view.KeyEvent;
import java.io.DataInputStream;
import java.io.EOFException;
import java.lang.reflect.Method;

// Session-only ADB shell process. No virtual hardware keyboard is attached.
public final class CeDeKeys {
    private final Object manager;
    private final Method inject;
    private final long[] held = new long[232];
    private int meta;

    CeDeKeys() throws Exception {
        Class<?> type;
        try {
            type = Class.forName("android.hardware.input.InputManagerGlobal");
        } catch (ClassNotFoundException older) {
            type = Class.forName("android.hardware.input.InputManager");
        }
        manager = type.getMethod("getInstance").invoke(null);
        inject = type.getMethod("injectInputEvent", InputEvent.class, int.class);
    }

    // USB keyboard usage to Android keycode. Escape belongs to the desktop.
    static final int[] SPECIAL = {
        66,0,67,61,62,69,70,71,72,73,73,74,75,68,55,56,76,115,
        131,132,133,134,135,136,137,138,139,140,141,142,120,116,121,
        124,122,92,112,123,93,22,21,20,19,143,154,155,156,157,160,
        145,146,147,148,149,150,151,152,153,144,158,73,82
    };
    static final int[] MOD = {113,59,57,117,114,60,58,118};
    static final int[] FLAGS = {8192,64,16,131072,16384,128,32,262144};

    static int code(int k) {
        if (k >= 224 && k < 232) return MOD[k-224];
        if (k >= 40 && k <= 101) return SPECIAL[k-40];
        if (k >= 30 && k <= 39) return 7 + (k-29)%10;
        if (k >= 4 && k <= 29) return 29 + k-4;
        return 0;
    }

    void change(int k, boolean down) throws Exception {
        if (code(k) == 0 || (held[k] != 0) == down) return;
        long now = SystemClock.uptimeMillis();
        if (down) held[k] = now;
        if (k >= 224) {
            int flag = FLAGS[k-224];
            meta = down ? meta | flag : meta & ~flag;
        }
        KeyEvent event = new KeyEvent(held[k], now, down ? KeyEvent.ACTION_DOWN : KeyEvent.ACTION_UP,
            code(k), 0, KeyEvent.normalizeMetaState(meta), KeyCharacterMap.VIRTUAL_KEYBOARD,
            0, 0, InputDevice.SOURCE_KEYBOARD);
        if (!down) held[k] = 0;
        if (!Boolean.TRUE.equals(inject.invoke(manager, event, 0))) throw new IllegalStateException();
    }

    void update(byte[] state) throws Exception {
        for (int k=4; k<=101; k++) {
            if (held[k] == 0) continue;
            boolean keep = false;
            for (int j=2; j<8; j++) if (state[j] == k) keep = true;
            if (!keep) change(k, false);
        }
        for (int i=0; i<8; i++) change(224+i, (state[0] & (1<<i)) != 0);
        for (int j=2; j<8; j++) change(state[j] & 255, true);
    }

    public static void main(String[] args) throws Exception {
        CeDeKeys keyboard = new CeDeKeys();
        DataInputStream stream = new DataInputStream(System.in);
        byte[] state = new byte[8];
        System.out.println("READY");
        try {
            while (true) {
                stream.readFully(state);
                keyboard.update(state);
            }
        } catch (EOFException closed) {
            // The native messaging session ended.
        } finally {
            keyboard.update(new byte[8]);
        }
    }
}
