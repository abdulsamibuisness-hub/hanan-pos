package com.hanancrockery.pos;

import android.util.Base64;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@CapacitorPlugin(name = "ThermalPrinter")
public class ThermalPrinterPlugin extends Plugin {
    private static final int CONNECT_TIMEOUT_MS = 4500;
    private static final int CHECK_TIMEOUT_MS = 2200;
    private static final int READ_TIMEOUT_MS = 8000;
    private static final int CHUNK_SIZE = 4096;
    private final ExecutorService executor = Executors.newCachedThreadPool();

    @PluginMethod
    public void checkStatus(PluginCall call) {
        String host = call.getString("host", "").trim();
        Integer portObj = call.getInt("port", 9100);
        int port = portObj != null ? portObj : 9100;

        if (host.isEmpty()) {
            JSObject result = new JSObject();
            result.put("connected", false);
            result.put("host", host);
            result.put("port", port);
            result.put("error", "Printer IP is empty");
            call.resolve(result);
            return;
        }

        executor.execute(() -> {
            long start = System.currentTimeMillis();
            try (Socket socket = new Socket()) {
                socket.connect(new InetSocketAddress(host, port), CHECK_TIMEOUT_MS);
                long latencyMs = Math.max(1, System.currentTimeMillis() - start);
                JSObject result = new JSObject();
                result.put("connected", true);
                result.put("host", host);
                result.put("port", port);
                result.put("latencyMs", latencyMs);
                call.resolve(result);
            } catch (Exception e) {
                JSObject result = new JSObject();
                result.put("connected", false);
                result.put("host", host);
                result.put("port", port);
                result.put("error", e.getMessage() != null ? e.getMessage() : "Printer unreachable");
                call.resolve(result);
            }
        });
    }

    @PluginMethod
    public void sendEscPos(PluginCall call) {
        String host = call.getString("host", "").trim();
        Integer port = call.getInt("port", 9100);
        String base64Payload = call.getString("base64", null);
        JSArray bytesArray = call.getArray("bytes");

        if (host.isEmpty()) {
            call.reject("Printer IP address is required.");
            return;
        }

        final byte[] payload;
        if (base64Payload != null && !base64Payload.isEmpty()) {
            try {
                payload = Base64.decode(base64Payload, Base64.DEFAULT);
            } catch (Exception e) {
                call.reject("Invalid base64 ESC/POS payload: " + e.getMessage());
                return;
            }
        } else if (bytesArray != null && bytesArray.length() > 0) {
            payload = new byte[bytesArray.length()];
            try {
                for (int i = 0; i < bytesArray.length(); i++) {
                    payload[i] = (byte) (bytesArray.getInt(i) & 0xFF);
                }
            } catch (Exception e) {
                call.reject("Invalid ESC/POS byte array: " + e.getMessage());
                return;
            }
        } else {
            call.reject("No ESC/POS data provided.");
            return;
        }

        if (payload.length == 0) {
            call.reject("ESC/POS payload is empty.");
            return;
        }

        executor.execute(() -> {
            try (Socket socket = new Socket()) {
                socket.setTcpNoDelay(true);
                socket.setSoTimeout(READ_TIMEOUT_MS);
                socket.connect(new InetSocketAddress(host, port != null ? port : 9100), CONNECT_TIMEOUT_MS);
                OutputStream out = socket.getOutputStream();

                // Stream in 4 KB chunks so low-RAM thermal printer buffers never drop raster lines
                int offset = 0;
                while (offset < payload.length) {
                    int count = Math.min(CHUNK_SIZE, payload.length - offset);
                    out.write(payload, offset, count);
                    out.flush();
                    offset += count;
                    if (offset < payload.length && payload.length > 16384) {
                        try {
                            Thread.sleep(10);
                        } catch (InterruptedException ignored) {
                            Thread.currentThread().interrupt();
                        }
                    }
                }
                // Give the printer briefly to consume trailing bytes before closing TCP socket
                try {
                    Thread.sleep(120);
                } catch (InterruptedException ignored) {
                    Thread.currentThread().interrupt();
                }

                JSObject result = new JSObject();
                result.put("ok", true);
                result.put("bytesSent", payload.length);
                call.resolve(result);
            } catch (Exception e) {
                call.reject("Printer connection failed (" + host + ":" + port + "): " + e.getMessage());
            }
        });
    }
}
