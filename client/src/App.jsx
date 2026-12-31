import React, { useState, useEffect, useCallback, useMemo } from 'react';
import axios from 'axios';
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  useNodesState,
  useEdgesState,
  MarkerType,
  Handle,
  Position,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import {
  Activity,
  AlertTriangle,
  Database,
  GitBranch,
  Plus,
  RefreshCw,
  ShieldAlert,
  Server,
  CheckCircle2,
  Search,
  Trash2,
} from 'lucide-react';

const API_BASE = import.meta.env.VITE_API_URL && import.meta.env.VITE_API_URL.includes('vorr-lite') ? import.meta.env.VITE_API_URL : 'https://onrender.com';

const typeIcons = {
  Frontend: Activity,
  Gateway: GitBranch,
  Microservice: Server,
  Database: Database,
  'Queue/Cache': RefreshCw,
};

const typeColors = {
  Frontend: '#6366f1',
  Gateway: '#3b82f6',
  Microservice: '#22c55e',
  Database: '#f59e0b',
  'Queue/Cache': '#a855f7',
};

const NodeComponent = ({ data }) => {
  const Icon = typeIcons[data.type] || Server;
  const color = typeColors[data.type] || '#22c55e';
  const { rawService, isRoot, isImpacted } = data;

  let borderColor = 'border-slate-700 bg-slate-900';
  let badge = 'bg-emerald-500/20 text-emerald-400';
  let statusLabel = 'HEALTHY';

  if (isRoot) {
    borderColor = 'border-red-500 bg-red-950/90 shadow-lg shadow-red-500/30';
    badge = 'bg-red-500 text-white';
    statusLabel = 'SIMULATED FAILURE';
  } else if (isImpacted) {
    borderColor = 'border-amber-500 bg-amber-950/80 shadow-md shadow-amber-500/20';
    badge = 'bg-amber-500/20 text-amber-300';
    statusLabel = 'BLAST RADIUS';
  }

  return (
    <div className={`p-3 rounded-lg border-2 text-left min-w-[210px] transition-all ${borderColor}`}>
      <div className="flex items-center justify-between gap-2 mb-1">
        <span className="text-[10px] uppercase tracking-wider font-semibold text-slate-400">
          {rawService?.type}
        </span>
        <span className={`text-[10px] px-1.5 py-0.5 rounded font-bold ${badge}`}>
          {statusLabel}
        </span>
      </div>
      <div className="flex items-center gap-2">
        <Icon className="w-4 h-4" style={{ color }} />
        <div className="font-bold text-slate-100 text-sm truncate">{rawService?.name || data.label}</div>
      </div>
      <div className="text-[11px] text-slate-400 mt-1 truncate">{rawService?.cloudResource}</div>
      <div className="text-[10px] text-indigo-400 mt-0.5">Team: {rawService?.ownerTeam}</div>
    </div>
  );
};

export default function App() {
  const [services, setServices] = useState([]);
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const [selectedService, setSelectedService] = useState(null);
  const [blastReport, setBlastReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [endpointQuery, setEndpointQuery] = useState('');

  const [showAddModal, setShowAddModal] = useState(false);
  const [newSvc, setNewSvc] = useState({
    name: '',
    type: 'Microservice',
    repoUrl: 'https://github.com',
    cloudResource: 'AWS EKS Pod',
    ownerTeam: 'Platform Engineering',
    exposedEndpoints: '/api/v1/resource',
    dependencies: '',
  });

  const buildGraph = useCallback((serviceList, activeBlastReport = null) => {
    const impactedIds = new Set(
      activeBlastReport ? activeBlastReport.impactedNodes.map((n) => n.id.toString()) : []
    );
    const rootCauseId = activeBlastReport?.rootCauseService?._id?.toString();
    const impactedEdgeSet = new Set(activeBlastReport?.impactedEdges || []);

    const flowNodes = serviceList.map((svc, idx) => {
      const id = svc._id.toString();
      const isRoot = id === rootCauseId;
      const isImpacted = impactedIds.has(id);

      return {
        id,
        type: 'serviceNode',
        position:
          svc.position?.x || svc.position?.y
            ? svc.position
            : { x: (idx % 3) * 280 + 100, y: Math.floor(idx / 3) * 160 + 50 },
        data: {
          label: svc.name,
          type: svc.type,
          rawService: svc,
          isRoot,
          isImpacted,
        },
        style: { background: 'transparent', border: 'none', padding: 0 },
      };
    });

    const flowEdges = [];
    serviceList.forEach((svc) => {
      const consumerId = svc._id.toString();
      (svc.dependencies || []).forEach((dep) => {
        const providerId = dep._id ? dep._id.toString() : dep.toString();
        const edgeKey = `${consumerId}->${providerId}`;
        const isAffectedEdge = impactedEdgeSet.has(edgeKey);

        flowEdges.push({
          id: edgeKey,
          source: consumerId,
          target: providerId,
          animated: true,
          type: 'smoothstep',
          label: isAffectedEdge ? 'FAILING PATH' : 'depends on',
          labelStyle: { fill: isAffectedEdge ? '#f87171' : '#94a3b8', fontSize: 10 },
          style: {
            stroke: isAffectedEdge ? '#ef4444' : '#475569',
            strokeWidth: isAffectedEdge ? 3 : 1.5,
          },
          markerEnd: {
            type: MarkerType.ArrowClosed,
            color: isAffectedEdge ? '#ef4444' : '#475569',
          },
        });
      });
    });

    setNodes(flowNodes);
    setEdges(flowEdges);
  }, [setNodes, setEdges]);

  const fetchServices = async () => {
    try {
      setLoading(true);
      setError('');
      const { data } = await axios.get(API_BASE);
      setServices(data);
      buildGraph(data, null);
      setBlastReport(null);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to connect to Vörr-Lite backend');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchServices();
  }, []);

  const handleSeedDemo = async () => {
    try {
      setLoading(true);
      const { data } = await axios.post(`${API_BASE}/seed`);
      setServices(data);
      setSelectedService(null);
      setBlastReport(null);
      buildGraph(data, null);
    } catch (err) {
      setError('Failed to seed demo topology');
    } finally {
      setLoading(false);
    }
  };

  const handleSimulateBlastRadius = async (serviceId) => {
    try {
      setLoading(true);
      const { data } = await axios.get(`${API_BASE}/${serviceId}/blast-radius`);
      setBlastReport(data);
      buildGraph(services, data);
    } catch (err) {
      setError(err.response?.data?.message || 'Blast radius simulation failed');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteService = async (serviceId) => {
    try {
      setLoading(true);
      await axios.delete(`${API_BASE}/${serviceId}`);
      setSelectedService(null);
      await fetchServices();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete service');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateService = async (e) => {
    e.preventDefault();
    try {
      setLoading(true);
      const payload = {
        ...newSvc,
        exposedEndpoints: newSvc.exposedEndpoints
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        dependencies: newSvc.dependencies
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      };
      await axios.post(API_BASE, payload);
      setShowAddModal(false);
      setNewSvc({
        name: '',
        type: 'Microservice',
        repoUrl: 'https://github.com',
        cloudResource: 'AWS EKS Pod',
        ownerTeam: 'Platform Engineering',
        exposedEndpoints: '/api/v1/resource',
        dependencies: '',
      });
      await fetchServices();
    } catch (err) {
      setError(err.response?.data?.message || 'Validation error creating service');
    } finally {
      setLoading(false);
    }
  };

  const onSelectionChange = useCallback(
    ({ nodes: selectedNodes }) => {
      if (selectedNodes.length > 0) {
        const node = selectedNodes[0];
        const svc = services.find((s) => s._id.toString() === node.id);
        setSelectedService(svc || null);
      } else {
        setSelectedService(null);
      }
    },
    [services]
  );

  const matchingProviders = useMemo(() =>
    endpointQuery.trim()
      ? services.filter((s) =>
          (s.exposedEndpoints || []).some((ep) =>
            ep.toLowerCase().includes(endpointQuery.toLowerCase())
          )
        )
      : [],
    [services, endpointQuery]
  );

  const affectedConsumers = useMemo(() =>
    matchingProviders.flatMap((provider) =>
      services.filter((consumer) =>
        (consumer.dependencies || []).some(
          (dep) => (dep._id || dep).toString() === provider._id.toString()
        )
      )
    ),
    [matchingProviders, services]
  );

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans">
      <header className="border-b border-slate-800 bg-slate-900/90 px-6 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-indigo-600 rounded-lg">
            <Activity className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight flex items-center gap-2">
              Vörr-Lite{' '}
              <span className="text-xs font-normal px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                Cloud Context & Blast-Radius Explorer
              </span>
            </h1>
            <p className="text-xs text-slate-400">
              Unified Service Dependency Graph & Pre-Deploy Impact Simulator
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={handleSeedDemo}
            disabled={loading}
            className="px-3 py-2 text-xs font-medium bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg flex items-center gap-2 transition"
          >
            <Database className="w-4 h-4 text-emerald-400" />
            Seed 7-Node Cloud Demo
          </button>
          <button
            onClick={() => setShowAddModal(true)}
            className="px-3 py-2 text-xs font-medium bg-indigo-600 hover:bg-indigo-500 rounded-lg flex items-center gap-2 transition"
          >
            <Plus className="w-4 h-4" />
            Register Service
          </button>
          {blastReport && (
            <button
              onClick={() => {
                setBlastReport(null);
                buildGraph(services, null);
              }}
              className="px-3 py-2 text-xs font-medium bg-amber-600 hover:bg-amber-500 rounded-lg flex items-center gap-2 transition"
            >
              <RefreshCw className="w-4 h-4" />
              Reset Simulation
            </button>
          )}
        </div>
      </header>

      {error && (
        <div className="bg-red-950/80 border-b border-red-800 px-6 py-2.5 text-xs text-red-200 flex items-center justify-between">
          <span>{error}</span>
          <button onClick={() => setError('')} className="underline">
            Dismiss
          </button>
        </div>
      )}

      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12">
        {/* LEFT: 8-column ReactFlow topology canvas */}
        <div className="lg:col-span-8 border-r border-slate-800 bg-slate-950/50 p-4">
          <div style={{ width: '100%', height: '100%', minHeight: '70vh' }}>
            <ReactFlow
              nodes={nodes}
              edges={edges}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              onSelectionChange={onSelectionChange}
              nodeTypes={{
                serviceNode: NodeComponent,
              }}
              fitView
              panOnScroll
              zoomOnScroll
            >
              <Background color="#1e293b" gap={16} />
              <Controls />
              <MiniMap
                nodeColor={(node) => {
                  const type = node.data?.rawService?.type;
                  return typeColors[type] || '#64748b';
                }}
                maskColor="rgba(15, 23, 42, 0.9)"
              />
            </ReactFlow>
          </div>
        </div>

        {/* RIGHT: 4-column sidebar */}
        <div
          className="lg:col-span-4 space-y-4 bg-slate-950/50 p-4 overflow-y-auto"
          style={{ maxHeight: '90vh' }}
        >
          {/* Pre-Deploy Breaking Change endpoint search */}
          <div className="bg-slate-900 border border-slate-800 rounded-lg p-4">
            <h3 className="text-sm font-medium text-slate-300 mb-3 flex items-center gap-2">
              <Search className="w-4 h-4" />
              Pre-Deploy Breaking Change
            </h3>
            <input
              type="text"
              placeholder="Search breaking change endpoint..."
              value={endpointQuery}
              onChange={(e) => setEndpointQuery(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 rounded px-3 py-2 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
            />
            <div className="mt-3 space-y-2">
              {matchingProviders.length === 0 && endpointQuery.trim() && (
                <p className="text-xs text-slate-500/60">No matching endpoints found</p>
              )}
              {matchingProviders.map((provider) => (
                <div key={provider._id} className="text-xs text-slate-300 bg-slate-800/50 rounded p-2">
                  <div className="flex items-center gap-1">
                    <span className="text-[10px] uppercase tracking-wider font-semibold text-slate-400">
                      {provider.type}
                    </span>
                    <strong className="text-slate-100">{provider.name}</strong>
                  </div>
                  <div className="text-indigo-400 mt-0.5 truncate">
                    {provider.exposedEndpoints?.map((ep, i) => (
                      <span key={i} className="ml-1 underline cursor-pointer">
                        {ep}
                      </span>
                    ))}
                  </div>
                  <div className="text-slate-500/80 mt-0.5">
                    Consumers:{' '}
                    {affectedConsumers
                      .filter((c) => c._id !== provider._id)
                      .map((c) => (
                        <span key={c._id} className="ml-1 text-emerald-400 cursor-pointer">
                          {c.name}
                        </span>
                      ))}
                  </div>
                </div>
              ))}
              {!endpointQuery.trim() && (
                <p className="text-xs text-slate-500/60 text-center py-4">
                  Type an endpoint path to find matching services
                </p>
              )}
            </div>
          </div>

          {/* Service Inspector panel */}
          <div className="bg-slate-900 border border-slate-800 rounded-lg p-4">
            <h3 className="text-sm font-medium text-slate-300 mb-3 flex items-center gap-2">
              <ShieldAlert className="w-4 h-4" />
              Service Inspector
            </h3>
            {selectedService ? (
              <div className="space-y-3">
                <div className="text-xs space-y-1">
                  <p>
                    <span className="text-slate-500">Name:</span>{' '}
                    <span className="text-slate-100 ml-1">{selectedService.name}</span>
                  </p>
                  <p>
                    <span className="text-slate-500">Type:</span>{' '}
                    <span className="text-slate-100 ml-1">{selectedService.type}</span>
                  </p>
                  <p>
                    <span className="text-slate-500">Cloud Resource:</span>{' '}
                    <span className="text-slate-100 ml-1">{selectedService.cloudResource}</span>
                  </p>
                  <p>
                    <span className="text-slate-500">Team:</span>{' '}
                    <span className="text-slate-100 ml-1">{selectedService.ownerTeam}</span>
                  </p>
                  <p>
                    <span className="text-slate-500">Health:</span>{' '}
                    <span className="text-slate-100 ml-1">{selectedService.healthStatus}</span>
                  </p>
                </div>
                <button
                  onClick={() => handleSimulateBlastRadius(selectedService._id)}
                  disabled={loading}
                  className="w-full text-xs font-medium bg-amber-600 hover:bg-amber-500 text-white py-2 rounded transition flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  <AlertTriangle className="w-4 h-4" />
                  Simulate Outage & Calculate Blast Radius
                </button>
                <button
                  onClick={() => handleDeleteService(selectedService._id)}
                  disabled={loading}
                  className="w-full text-xs font-medium bg-red-600 hover:bg-red-500 text-white py-2 rounded transition flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  <Trash2 className="w-4 h-4" />
                  Delete Service
                </button>
              </div>
            ) : (
              <p className="text-xs text-slate-500/60 text-center py-4">
                Select a node in the graph to inspect
              </p>
            )}
          </div>

          {/* Blast-Radius Triage Report card */}
          <div className="bg-slate-900 border border-slate-800 rounded-lg p-4">
            <h3 className="text-sm font-medium text-slate-300 mb-3 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" />
              Blast-Radius Triage Report
            </h3>
            <div className="space-y-2">
              <div className="bg-slate-800/50 rounded p-3">
                <div className="text-xs text-slate-500">totalImpactedCount</div>
                <div className="text-2xl font-bold text-slate-100">
                  {blastReport ? blastReport.totalImpactedCount : 0}
                </div>
              </div>
              <div className="bg-slate-800/50 rounded p-3">
                <div className="text-xs text-slate-500">teamsToPage</div>
                <div className="text-sm font-medium text-slate-100 flex flex-wrap gap-1">
                  {blastReport?.teamsToPage?.map((t) => (
                    <span
                      key={t}
                      className="px-2 py-0.5 bg-indigo-500/20 text-indigo-300 rounded text-xs"
                    >
                      {t}
                    </span>
                  ))}
                  {!blastReport?.teamsToPage?.length && (
                    <span className="text-slate-500/60">None</span>
                  )}
                </div>
              </div>
              <div className="bg-slate-800/50 rounded p-3">
                <div className="text-xs text-slate-500">impactedNodes</div>
                <div className="text-2xl font-bold text-slate-100">
                  {blastReport?.impactedNodes?.length || 0}
                </div>
                {blastReport?.impactedNodes?.length > 0 && (
                  <div className="mt-2 max-h-40 overflow-y-auto space-y-1">
                    {blastReport.impactedNodes.map((n, i) => (
                      <div key={i} className="text-xs text-slate-300 bg-slate-900/50 rounded p-1.5">
                        <div className="flex items-center gap-1">
                          <span className="text-[10px] uppercase tracking-wider font-semibold text-slate-400">
                            {n.type}
                          </span>
                          <span className="font-medium">{n.name}</span>
                        </div>
                        <div className="text-[10px] text-slate-500 mt-0.5">
                          Team: {n.ownerTeam} • {n.impactSeverity} • Hop {n.hopDistance}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Register New Cloud Service modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 w-full max-w-md max-h-[90vh] overflow-y-auto">
            <h2 className="text-lg font-bold mb-4">Register New Cloud Service</h2>
            <form onSubmit={handleCreateService} className="space-y-4">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Service Name *</label>
                <input
                  type="text"
                  value={newSvc.name}
                  onChange={(e) => setNewSvc({ ...newSvc, name: e.target.value })}
                  className="w-full bg-slate-800 border border-slate-700 rounded px-3 py-2 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                  placeholder="e.g., User Auth Service"
                  required
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Type *</label>
                <select
                  value={newSvc.type}
                  onChange={(e) => setNewSvc({ ...newSvc, type: e.target.value })}
                  className="w-full bg-slate-800 border border-slate-700 rounded px-3 py-2 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                >
                  <option value="Frontend">Frontend</option>
                  <option value="Gateway">Gateway</option>
                  <option value="Microservice">Microservice</option>
                  <option value="Database">Database</option>
                  <option value="Queue/Cache">Queue/Cache</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Repository URL *</label>
                <input
                  type="url"
                  value={newSvc.repoUrl}
                  onChange={(e) => setNewSvc({ ...newSvc, repoUrl: e.target.value })}
                  className="w-full bg-slate-800 border border-slate-700 rounded px-3 py-2 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                  placeholder="https://github.com/..."
                  required
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Cloud Resource *</label>
                <input
                  type="text"
                  value={newSvc.cloudResource}
                  onChange={(e) => setNewSvc({ ...newSvc, cloudResource: e.target.value })}
                  className="w-full bg-slate-800 border border-slate-700 rounded px-3 py-2 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                  placeholder="e.g., AWS EKS Pod, GCP Cloud Run"
                  required
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Owner Team *</label>
                <input
                  type="text"
                  value={newSvc.ownerTeam}
                  onChange={(e) => setNewSvc({ ...newSvc, ownerTeam: e.target.value })}
                  className="w-full bg-slate-800 border border-slate-700 rounded px-3 py-2 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                  placeholder="e.g., Platform Engineering"
                  required
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">
                  Exposed Endpoints (comma-separated)
                </label>
                <input
                  type="text"
                  value={newSvc.exposedEndpoints}
                  onChange={(e) => setNewSvc({ ...newSvc, exposedEndpoints: e.target.value })}
                  className="w-full bg-slate-800 border border-slate-700 rounded px-3 py-2 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                  placeholder="/api/v1/users, /api/v1/auth"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">
                  Dependencies (comma-separated service IDs)
                </label>
                <input
                  type="text"
                  value={newSvc.dependencies}
                  onChange={(e) => setNewSvc({ ...newSvc, dependencies: e.target.value })}
                  className="w-full bg-slate-800 border border-slate-700 rounded px-3 py-2 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                  placeholder="507f1f77bcf86cd799439011, 507f1f77bcf86cd799439012"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">X Position</label>
                  <input
                    type="number"
                    value={newSvc.position?.x ?? ''}
                    onChange={(e) =>
                      setNewSvc({
                        ...newSvc,
                        position: { ...newSvc.position, x: parseInt(e.target.value) || 0 },
                      })
                    }
                    className="w-full bg-slate-800 border border-slate-700 rounded px-3 py-2 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                    placeholder="100"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Y Position</label>
                  <input
                    type="number"
                    value={newSvc.position?.y ?? ''}
                    onChange={(e) =>
                      setNewSvc({
                        ...newSvc,
                        position: { ...newSvc.position, y: parseInt(e.target.value) || 0 },
                      })
                    }
                    className="w-full bg-slate-800 border border-slate-700 rounded px-3 py-2 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                    placeholder="100"
                  />
                </div>
              </div>
              <div className="flex gap-3 pt-4">
                <button
                  type="submit"
                  disabled={loading}
                  className="flex-1 px-4 py-2 text-sm font-medium bg-indigo-600 hover:bg-indigo-500 rounded-lg transition disabled:opacity-50"
                >
                  Create Service
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  disabled={loading}
                  className="flex-1 px-4 py-2 text-sm font-medium bg-slate-700 hover:bg-slate-600 rounded-lg transition disabled:opacity-50"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
