package com.hanancrockery.pos;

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
    private static final int CONNECT_TIMEOUT_MS = 4000;
    private static final int CHECK_TIMEOUT_MS = 2200;
    private static final int READ_TIMEOUT_MS = 4000;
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
        JSArray bytesArray = call.getArray("bytes");

        if (host.isEmpty()) {
            call.reject("Printer IP address is required.");
            return;
        }
        if (bytesArray == null || bytesArray.length() == 0) {
            call.reject("No ESC/POS data provided.");
            return;
        }

        final byte[] payload = new byte[bytesArray.length()];
        try {
            for (int i = 0; i < bytesArray.length(); i++) {
                payload[i] = (byte) (bytesArray.getInt(i) & 0xFF);
            }
        } catch (Exception e) {
            call.reject("Invalid ESC/POS byte array: " + e.getMessage());
            return;
        }

        executor.execute(() -> {
            try (Socket socket = new Socket()) {
                socket.setSoTimeout(READ_TIMEOUT_MS);
                socket.connect(new InetSocketAddress(host, port != null ? port : 9100), CONNECT_TIMEOUT_MS);
                OutputStream out = socket.getOutputStream();
                out.write(payload);
                out.flush();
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
