import { useState, useEffect } from 'react';
import { Users, CheckCircle, XCircle, Mail, Phone, Briefcase, AlertCircle, Clock, FileText } from 'lucide-react';
import { userService } from '../../services/user.service';
import { worldService } from '../../services/world.service';
import { useAuth } from '../../hooks/useAuth';
import type { User } from '../../types/user.types';
import type { World } from '../../types/world.types';

const DocentesPendientes = () => {
  const { userProfile } = useAuth();
  const [pendingDocentes, setPendingDocentes] = useState<User[]>([]);
  const [worlds, setWorlds] = useState<World[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [selectedDocente, setSelectedDocente] = useState<User | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const [docentes, worldsList] = await Promise.all([
        userService.getPendingDocentes(),
        worldService.getAll()
      ]);
      setPendingDocentes(docentes);
      setWorlds(worldsList);
    } catch (error) {
      console.error('Error loading pending docentes:', error);
    } finally {
      setLoading(false);
    }
  };

  const getWorldName = (worldId: string | null) => {
    if (!worldId) return 'Sin mundo';
    const world = worlds.find(w => w.id === worldId);
    return world?.name || worldId;
  };

  const handleApprove = async (docente: User) => {
    if (!userProfile?.id) return;
    
    setActionLoading(docente.id);
    try {
      await userService.approveDocente(docente.id, userProfile.id);
      await loadData();
    } catch (error) {
      console.error('Error approving docente:', error);
      alert('Error al aprobar docente');
    } finally {
      setActionLoading(null);
    }
  };

  const handleRejectClick = (docente: User) => {
    setSelectedDocente(docente);
    setRejectionReason('');
    setShowRejectModal(true);
  };

  const handleRejectConfirm = async () => {
    if (!selectedDocente || !userProfile?.id) return;
    
    if (!rejectionReason.trim()) {
      alert('Debes proporcionar una razón para el rechazo');
      return;
    }

    setActionLoading(selectedDocente.id);
    try {
      await userService.rejectDocente(selectedDocente.id, rejectionReason, userProfile.id);
      setShowRejectModal(false);
      setSelectedDocente(null);
      setRejectionReason('');
      await loadData();
    } catch (error) {
      console.error('Error rejecting docente:', error);
      alert('Error al rechazar docente');
    } finally {
      setActionLoading(null);
    }
  };

  if (loading) {
    return (
      <div className="p-8">
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="text-center">
            <div className="spinner w-12 h-12 border-4 border-primary-200 border-t-primary-600 mx-auto mb-4"></div>
            <p className="text-gray-600">Cargando solicitudes pendientes...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-3 bg-secondary-100 rounded-xl">
              <Clock className="w-6 h-6 text-secondary-600" />
            </div>
            <div>
              <h1 className="text-3xl font-bold text-gray-900">
                Docentes Pendientes
              </h1>
              <p className="text-gray-600">
                Solicitudes de docentes esperando aprobación
              </p>
            </div>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div className="card">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-yellow-100 rounded-xl">
                <AlertCircle className="w-6 h-6 text-yellow-600" />
              </div>
              <div>
                <p className="text-sm text-gray-600">Pendientes</p>
                <p className="text-2xl font-bold text-gray-900">{pendingDocentes.length}</p>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-green-100 rounded-xl">
                <CheckCircle className="w-6 h-6 text-green-600" />
              </div>
              <div>
                <p className="text-sm text-gray-600">Promedio respuesta</p>
                <p className="text-2xl font-bold text-gray-900">24-48h</p>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-blue-100 rounded-xl">
                <Users className="w-6 h-6 text-blue-600" />
              </div>
              <div>
                <p className="text-sm text-gray-600">En revisión</p>
                <p className="text-2xl font-bold text-gray-900">
                  {pendingDocentes.filter(d => actionLoading !== d.id).length}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* List */}
        {pendingDocentes.length === 0 ? (
          <div className="card text-center py-12">
            <div className="inline-flex items-center justify-center w-16 h-16 bg-gray-100 rounded-full mb-4">
              <CheckCircle className="w-8 h-8 text-gray-400" />
            </div>
            <h3 className="text-xl font-bold text-gray-900 mb-2">
              No hay solicitudes pendientes
            </h3>
            <p className="text-gray-600">
              Todas las solicitudes de docentes han sido procesadas
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {pendingDocentes.map((docente) => (
              <div key={docente.id} className="card hover:shadow-lg transition-shadow">
                <div className="flex flex-col lg:flex-row gap-6">
                  {/* Left: Info */}
                  <div className="flex-1 space-y-4">
                    <div className="flex items-start justify-between">
                      <div>
                        <h3 className="text-xl font-bold text-gray-900 mb-1">
                          {docente.name}
                        </h3>
                        <div className="flex items-center gap-2 text-sm text-gray-600">
                          <Mail className="w-4 h-4" />
                          {docente.email}
                        </div>
                      </div>
                      <span className="px-3 py-1 bg-yellow-100 text-yellow-800 text-xs font-semibold rounded-full">
                        Pendiente
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="flex items-center gap-2 text-sm">
                        <Users className="w-4 h-4 text-gray-500" />
                        <span className="text-gray-600">Mundo:</span>
                        <span className="font-medium text-gray-900">
                          {getWorldName(docente.world_id)}
                        </span>
                      </div>

                      {docente.verification_data?.employee_id && (
                        <div className="flex items-center gap-2 text-sm">
                          <Briefcase className="w-4 h-4 text-gray-500" />
                          <span className="text-gray-600">Código:</span>
                          <span className="font-medium text-gray-900">
                            {docente.verification_data.employee_id}
                          </span>
                        </div>
                      )}

                      {docente.verification_data?.phone && (
                        <div className="flex items-center gap-2 text-sm">
                          <Phone className="w-4 h-4 text-gray-500" />
                          <span className="text-gray-600">Teléfono:</span>
                          <span className="font-medium text-gray-900">
                            {docente.verification_data.phone}
                          </span>
                        </div>
                      )}

                      <div className="flex items-center gap-2 text-sm">
                        <Clock className="w-4 h-4 text-gray-500" />
                        <span className="text-gray-600">Registrado:</span>
                        <span className="font-medium text-gray-900">
                          {docente.created_at?.toDate().toLocaleDateString('es-ES', {
                            year: 'numeric',
                            month: 'short',
                            day: 'numeric'
                          })}
                        </span>
                      </div>
                    </div>

                    {docente.verification_data?.notes && (
                      <div className="flex items-start gap-2 text-sm bg-gray-50 p-3 rounded-lg">
                        <FileText className="w-4 h-4 text-gray-500 mt-0.5 shrink-0" />
                        <div>
                          <span className="text-gray-600 font-medium">Notas:</span>
                          <p className="text-gray-700 mt-1">{docente.verification_data.notes}</p>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Right: Actions */}
                  <div className="flex flex-col gap-3 lg:min-w-40">
                    <button
                      onClick={() => handleApprove(docente)}
                      disabled={actionLoading === docente.id}
                      className="btn-primary flex items-center justify-center gap-2"
                    >
                      {actionLoading === docente.id ? (
                        <>
                          <div className="spinner w-4 h-4 border-2 border-white border-t-transparent"></div>
                          <span>Procesando...</span>
                        </>
                      ) : (
                        <>
                          <CheckCircle className="w-4 h-4" />
                          <span>Aprobar</span>
                        </>
                      )}
                    </button>

                    <button
                      onClick={() => handleRejectClick(docente)}
                      disabled={actionLoading === docente.id}
                      className="btn-ghost text-red-600 hover:bg-red-50 flex items-center justify-center gap-2"
                    >
                      <XCircle className="w-4 h-4" />
                      <span>Rechazar</span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Reject Modal */}
        {showRejectModal && selectedDocente && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl">
              <h3 className="text-xl font-bold text-gray-900 mb-4">
                Rechazar solicitud de {selectedDocente.name}
              </h3>
              
              <p className="text-gray-600 text-sm mb-4">
                Por favor proporciona una razón para el rechazo. Esta información será enviada al usuario por correo electrónico.
              </p>

              <textarea
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder="Ej: Los datos proporcionados no coinciden con nuestros registros..."
                rows={4}
                className="w-full border border-gray-300 rounded-lg p-3 text-sm focus:ring-2 focus:ring-red-500 focus:border-transparent resize-none mb-4"
              />

              <div className="flex gap-3">
                <button
                  onClick={() => {
                    setShowRejectModal(false);
                    setSelectedDocente(null);
                    setRejectionReason('');
                  }}
                  className="btn-ghost flex-1"
                  disabled={actionLoading === selectedDocente.id}
                >
                  Cancelar
                </button>
                <button
                  onClick={handleRejectConfirm}
                  disabled={actionLoading === selectedDocente.id || !rejectionReason.trim()}
                  className="btn-primary bg-red-600 hover:bg-red-700 flex-1 flex items-center justify-center gap-2"
                >
                  {actionLoading === selectedDocente.id ? (
                    <>
                      <div className="spinner w-4 h-4 border-2 border-white border-t-transparent"></div>
                      <span>Rechazando...</span>
                    </>
                  ) : (
                    <>
                      <XCircle className="w-4 h-4" />
                      <span>Rechazar</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default DocentesPendientes;
