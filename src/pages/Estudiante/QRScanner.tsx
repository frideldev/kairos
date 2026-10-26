import React, { useState, useRef } from 'react';
import { QrCode, Camera, CheckCircle, XCircle, Clock } from 'lucide-react';
import { BrowserMultiFormatReader } from '@zxing/browser';
import { DecodeHintType, BarcodeFormat } from '@zxing/library';
import { AttendanceService } from '../../services/attendance.service';
import { ClassSessionService } from '../../services/class-session.service';
import { useAuth } from '../../hooks/useAuth';

export const QRScanner: React.FC = () => {
  const { userProfile } = useAuth();
  const [scanning, setScanning] = useState(false);
  const [result, setResult] = useState<{
    success: boolean;
    is_punctual: boolean;
    xp_earned: number;
    message: string;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [manualToken, setManualToken] = useState('');
  const [, setValidationDebug] = useState<any>(null);
  const [debugLogs, setDebugLogs] = useState<{ time: string; level: string; msg: string }[]>([]);
  const [showDebug, setShowDebug] = useState(false);

  // Referencias para controlar el escaneo
  const isProcessingRef = useRef(false);
  const lastScannedRef = useRef<string>('');
  const scanTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // ── Panel de debug en pantalla (para depurar desde móvil sin consola) ──
  const addLog = (level: 'info' | 'warn' | 'error', msg: string) => {
    const time = new Date().toLocaleTimeString('es-BO', { hour12: false });
    setDebugLogs(prev => [...prev.slice(-99), { time, level, msg }]);
    if (level === 'error') console.error('[QRScanner]', msg);
    else if (level === 'warn') console.warn('[QRScanner]', msg);
    else console.log('[QRScanner]', msg);
  };

  const startScan = async () => {
    try {
      addLog('info', '▶ startScan iniciado');
      setScanning(true);
      setResult(null);
      isProcessingRef.current = false;
      lastScannedRef.current = '';

      // Solicitar permisos de cámara con configuración optimizada para móviles
      addLog('info', 'Solicitando permiso de cámara (facingMode: environment)...');
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { 
          facingMode: 'environment', // Preferir cámara trasera
          width: { ideal: 1280 },
          height: { ideal: 720 },
          aspectRatio: { ideal: 16/9 }
        }
      });
      addLog('info', `✅ Stream obtenido — pistas: ${stream.getVideoTracks().map(t => t.label).join(', ') || '(sin etiqueta)'}`);

      const videoElement = document.getElementById('video') as HTMLVideoElement;
      if (!videoElement) {
        addLog('error', '❌ videoElement no encontrado en DOM');
        stream.getTracks().forEach(track => track.stop());
        setScanning(false);
        return;
      }

      // Asignar el stream al video element
      videoElement.srcObject = stream;
      addLog('info', 'Stream asignado al elemento <video>');

      // Configurar hints para optimizar detección de QR
      const hints = new Map();
      hints.set(DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.QR_CODE]);
      hints.set(DecodeHintType.TRY_HARDER, true);

      // Iniciar el lector de QR con configuración optimizada
      const codeReader = new BrowserMultiFormatReader(hints);
      
      // Listar dispositivos de video disponibles después de tener permisos
      const videoInputDevices = await BrowserMultiFormatReader.listVideoInputDevices();
      addLog('info', `Cámaras detectadas: ${videoInputDevices.length} — ${videoInputDevices.map(d => d.label || d.deviceId.slice(0,8)).join(' | ')}`);
      
      if (videoInputDevices.length === 0) {
        addLog('error', '❌ Sin cámaras disponibles');
        alert('No se detectó ninguna cámara');
        stream.getTracks().forEach(track => track.stop());
        setScanning(false);
        return;
      }

      // Buscar cámara trasera en móviles o usar la primera disponible
      let selectedDeviceId = videoInputDevices[0].deviceId;
      const backCamera = videoInputDevices.find(device => 
        device.label.toLowerCase().includes('back') || 
        device.label.toLowerCase().includes('trasera') ||
        device.label.toLowerCase().includes('rear')
      );
      if (backCamera) {
        selectedDeviceId = backCamera.deviceId;
        addLog('info', `📷 Cámara trasera seleccionada: ${backCamera.label}`);
      } else {
        addLog('warn', `⚠️ No se encontró cámara trasera, usando: ${videoInputDevices[0].label || 'primera disponible'}`);
      }

      addLog('info', 'Iniciando decodificación de QR...');
      const controls = await codeReader.decodeFromVideoDevice(
        selectedDeviceId,
        videoElement,
        async (result, _error) => {
          // Solo procesar si no estamos ya procesando un código
          if (result && !isProcessingRef.current) {
            const qrToken = result.getText();
            addLog('info', `📷 QR detectado: ${qrToken.slice(0, 20)}${qrToken.length > 20 ? '...' : ''}`);
            
            // Evitar procesar el mismo código múltiples veces
            if (qrToken === lastScannedRef.current) {
              addLog('warn', 'QR duplicado, ignorando');
              return;
            }
            
            lastScannedRef.current = qrToken;
            isProcessingRef.current = true;
            
            // Detener la decodificación inmediatamente
            if (controls) {
              controls.stop();
            }
            
            // Detener el stream de video
            const currentStream = videoElement.srcObject as MediaStream;
            if (currentStream) {
              currentStream.getTracks().forEach(track => track.stop());
            }
            
            setScanning(false);
            await handleScan(qrToken);
          }
          
          // Ignorar silenciosamente NotFoundException (es normal cuando no hay QR visible)
        }
      );
      addLog('info', '✅ Decodificador activo, esperando QR...');
    } catch (error: any) {
      addLog('error', `❌ Error en startScan — ${error.name}: ${error.message}`);
      if (error.name === 'NotAllowedError' || error.name === 'PermissionDeniedError') {
        alert('Por favor, permite el acceso a la cámara para escanear códigos QR');
      } else if (error.name === 'NotFoundError' || error.name === 'DevicesNotFoundError') {
        alert('No se encontró ninguna cámara en tu dispositivo');
      } else {
        alert('Error al iniciar el escáner. Por favor, verifica los permisos de cámara.');
      }
      setScanning(false);
    }
  };

  const stopScan = () => {
    addLog('info', '⏹ stopScan llamado');
    // Limpiar referencias
    isProcessingRef.current = false;
    lastScannedRef.current = '';
    if (scanTimeoutRef.current) {
      clearTimeout(scanTimeoutRef.current);
      scanTimeoutRef.current = null;
    }
    
    const videoElement = document.getElementById('video') as HTMLVideoElement;
    if (videoElement && videoElement.srcObject) {
      const stream = videoElement.srcObject as MediaStream;
      stream.getTracks().forEach(track => track.stop());
      videoElement.srcObject = null;
    }
    setScanning(false);
  };

  const handleScan = async (qrToken: string) => {
    try {
      addLog('info', `🔄 handleScan iniciado — token: ${qrToken.slice(0, 24)}${qrToken.length > 24 ? '...' : ''}`);
      setLoading(true);
      
      if (!userProfile?.id) {
        addLog('error', '❌ userProfile.id no disponible');
        alert('Error: No se pudo obtener tu información de usuario');
        setLoading(false);
        return;
      }
      addLog('info', `👤 Usuario: ${userProfile.id}`);

      addLog('info', 'Llamando a AttendanceService.recordAttendance...');
      const response = await AttendanceService.recordAttendance(qrToken, userProfile.id);
      addLog(
        response.success ? 'info' : 'warn',
        `📨 Respuesta — success:${response.success} puntual:${response.is_punctual} xp:${response.xp_earned} msg:"${response.message}"`
      );
      
      // Guardar debug info si está disponible
      const debugInfo = (response as any).debugInfo;
      if (debugInfo) {
        setValidationDebug(debugInfo);
        addLog('info', `🔍 debugInfo: ${JSON.stringify(debugInfo).slice(0, 120)}`);
      } else {
        const manualDebug = {
          nowISO: new Date().toISOString(),
          nowLocal: new Date().toLocaleString('es-BO'),
          message: 'Debug info no disponible desde servidor'
        };
        setValidationDebug(manualDebug);
        addLog('info', `🕐 Hora local: ${manualDebug.nowLocal}`);
      }
      
      setResult({
        success: response.success,
        is_punctual: response.is_punctual,
        xp_earned: response.xp_earned,
        message: response.message
      });
    } catch (error: any) {
      addLog('error', `❌ Error en handleScan — ${error?.name ?? 'Error'}: ${error?.message ?? String(error)}`);
      setResult({
        success: false,
        is_punctual: false,
        xp_earned: 0,
        message: 'Error al registrar asistencia'
      });
    } finally {
      setLoading(false);
    }
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const input = manualToken.trim();
    if (!input) return;

    if (/^\d{6}$/.test(input)) {
      // Código corto de 6 dígitos → resolver qr_token
      const session = await ClassSessionService.getSessionByCode(input);
      if (!session) {
        setResult({
          success: false,
          is_punctual: false,
          xp_earned: 0,
          message: 'Código inválido o la sesión no está activa. Verifica con tu docente.',
        });
        setManualToken('');
        return;
      }
      await handleScan(session.qr_token);
    } else {
      // Token raw (compatibilidad hacia atrás)
      await handleScan(input);
    }
    setManualToken('');
  };

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      <div className="text-center mb-8">
        <QrCode className="w-16 h-16 mx-auto mb-4 text-blue-500" />
        <h1 className="text-3xl font-bold mb-2">Registrar Asistencia</h1>
        <p className="text-gray-600">
          Escanea el código QR mostrado por tu docente
        </p>
      </div>

      {/* Scanner Section */}
      {!result && (
        <div className="bg-white rounded-lg shadow-lg p-6 mb-6">
          {!scanning ? (
            <div className="text-center">
              <button
                onClick={startScan}
                className="bg-blue-500 text-white px-8 py-4 rounded-lg hover:bg-blue-600 flex items-center gap-3 mx-auto text-lg font-semibold"
              >
                <Camera className="w-6 h-6" />
                Abrir Escáner
              </button>

              {/* Manual Input Option */}
              <div className="mt-8 pt-8 border-t">
                <p className="text-sm text-gray-600 mb-2">
                  ¿No pudiste escanear el QR? Ingresa el <strong>código de 6 dígitos</strong> que dictó tu docente.
                </p>
                <form onSubmit={handleManualSubmit} className="flex flex-col sm:flex-row gap-3">
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={manualToken}
                    onChange={(e) => setManualToken(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="000000"
                    className="flex-1 border-2 rounded-lg px-4 py-3 text-center text-2xl tracking-[0.4em] font-mono"
                  />
                  <button
                    type="submit"
                    className="w-full sm:w-auto bg-blue-500 text-white px-6 py-3 rounded-lg hover:bg-blue-600 disabled:opacity-50 font-semibold text-base"
                    disabled={loading || manualToken.length < 6}
                  >
                    Enviar
                  </button>
                </form>
              </div>
            </div>
          ) : (
            <div>
              <div className="relative bg-black rounded-lg overflow-hidden mb-4">
                <video
                  id="video"
                  className="w-full h-96 object-cover"
                  autoPlay
                  playsInline
                />
                <div className="absolute inset-0 border-4 border-blue-500 pointer-events-none">
                  <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-48 h-48 border-4 border-white rounded-lg"></div>
                </div>
              </div>

              <div className="text-center">
                <p className="text-gray-600 mb-4">
                  Apunta tu cámara al código QR
                </p>
                <button
                  onClick={stopScan}
                  className="bg-red-500 text-white px-6 py-2 rounded-lg hover:bg-red-600"
                >
                  Cancelar Escaneo
                </button>
              </div>
            </div>
          )}

          {loading && (
            <div className="text-center py-8">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto mb-4"></div>
              <p className="text-gray-600">Registrando asistencia...</p>
            </div>
          )}
        </div>
      )}

      {/* Result Section */}
      {result && (
        <div className="bg-white rounded-lg shadow-lg p-8 text-center">
          {result.success ? (
            <>
              {result.is_punctual ? (
                <>
                  <CheckCircle className="w-20 h-20 mx-auto mb-4 text-green-500" />
                  <h2 className="text-2xl font-bold text-green-600 mb-2">
                    ¡Excelente!
                  </h2>
                  <p className="text-lg mb-4">{result.message}</p>
                  <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-6">
                    <p className="text-3xl font-bold text-green-600">
                      +{result.xp_earned} XP
                    </p>
                    <p className="text-sm text-green-700">Puntualidad</p>
                  </div>
                </>
              ) : (
                <>
                  <Clock className="w-20 h-20 mx-auto mb-4 text-yellow-500" />
                  <h2 className="text-2xl font-bold text-yellow-600 mb-2">
                    Asistencia Registrada
                  </h2>
                  <p className="text-lg mb-4">{result.message}</p>
                  <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 mb-6">
                    <p className="text-3xl font-bold text-yellow-600">0 XP</p>
                    <p className="text-sm text-yellow-700">
                      Llegaste tarde, pero tu asistencia fue registrada
                    </p>
                  </div>
                </>
              )}
            </>
          ) : (
            <>
              <XCircle className="w-20 h-20 mx-auto mb-4 text-red-500" />
              <h2 className="text-2xl font-bold text-red-600 mb-2">
                Error
              </h2>
              <p className="text-lg mb-6">{result.message}</p>
            </>
          )}
          <button
            onClick={() => {
              setResult(null);
              setScanning(false);
            }}
            className="bg-blue-500 text-white px-8 py-3 rounded-lg hover:bg-blue-600"
          >
            Escanear Otro Código
          </button>
        </div>
      )}

      {/* Instructions */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-6 mt-6">
        <h3 className="font-semibold text-blue-900 mb-3">Instrucciones</h3>
        <ul className="text-sm text-blue-800 space-y-2">
          <li className="flex items-start gap-2">
            <span className="text-blue-500 font-bold">1.</span>
            <span>Asegúrate de que tu docente haya iniciado la sesión y mostrado el código QR</span>
          </li>
          <li className="flex items-start gap-2">
            <span className="text-blue-500 font-bold">2.</span>
            <span>Haz clic en "Abrir Escáner" y permite el acceso a tu cámara</span>
          </li>
          <li className="flex items-start gap-2">
            <span className="text-blue-500 font-bold">3.</span>
            <span>Apunta tu cámara al código QR hasta que se lea automáticamente</span>
          </li>
          <li className="flex items-start gap-2">
            <span className="text-blue-500 font-bold">4.</span>
            <span>Si llegas puntual (primeros 5-10 min) obtendrás +5 XP</span>
          </li>
          <li className="flex items-start gap-2">
            <span className="text-blue-500 font-bold">5.</span>
            <span>Si llegas tarde, tu asistencia se registra pero no recibirás XP</span>
          </li>
        </ul>
      </div>

      {/* ── Panel de Debug en Pantalla (depuración móvil) ───────────────── */}
      <div className="mt-6">
        <button
          onClick={() => setShowDebug(prev => !prev)}
          className="w-full text-xs px-3 py-2 rounded-lg border border-gray-300 bg-gray-50 text-gray-500 flex items-center justify-between"
        >
          <span>🐛 Debug ({debugLogs.length} entradas)</span>
          <span>{showDebug ? '▲ ocultar' : '▼ mostrar'}</span>
        </button>

        {showDebug && (
          <div className="mt-2 border border-gray-300 rounded-lg overflow-hidden">
            <div className="flex justify-between items-center px-3 py-1 bg-gray-100 border-b border-gray-300">
              <span className="text-xs font-semibold text-gray-600">Logs en pantalla</span>
              <button
                onClick={() => setDebugLogs([])}
                className="text-xs text-red-500 hover:text-red-700"
              >
                Limpiar
              </button>
            </div>
            <div className="bg-gray-900 max-h-64 overflow-y-auto p-2 space-y-0.5">
              {debugLogs.length === 0 ? (
                <p className="text-gray-500 text-xs italic">Sin entradas aún. Abre el escáner para empezar.</p>
              ) : (
                [...debugLogs].reverse().map((log, i) => (
                  <div
                    key={i}
                    className={`text-xs font-mono leading-tight ${
                      log.level === 'error'
                        ? 'text-red-400'
                        : log.level === 'warn'
                        ? 'text-yellow-300'
                        : 'text-green-300'
                    }`}
                  >
                    <span className="text-gray-500">{log.time} </span>
                    {log.msg}
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
