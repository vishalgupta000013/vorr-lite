const calculateBlastRadius = (allServices, failedNodeId) => {
  const serviceMap = new Map();
  const reverseDeps = new Map();

  allServices.forEach((svc) => {
    const id = svc._id.toString();
    serviceMap.set(id, svc);
    reverseDeps.set(id, []);
  });

  allServices.forEach((svc) => {
    const consumerId = svc._id.toString();
    (svc.dependencies || []).forEach((dep) => {
      const providerId = dep._id ? dep._id.toString() : dep.toString();
      if (reverseDeps.has(providerId)) {
        reverseDeps.get(providerId).push(consumerId);
      }
    });
  });

  const visited = new Set([failedNodeId]);
  const queue = [{ id: failedNodeId, depth: 0 }];
  const impactedNodes = [];
  const impactedEdges = [];
  const teamsToPage = new Set();

  while (queue.length > 0) {
    const { id, depth } = queue.shift();
    const currentSvc = serviceMap.get(id);
    if (currentSvc) teamsToPage.add(currentSvc.ownerTeam);

    if (depth > 0 && currentSvc) {
      impactedNodes.push({
        id: currentSvc._id,
        name: currentSvc.name,
        type: currentSvc.type,
        ownerTeam: currentSvc.ownerTeam,
        hopDistance: depth,
        impactSeverity: depth === 1 ? 'Critical (Direct Consumer)' : 'Degraded (Cascading)',
      });
    }

    const consumers = reverseDeps.get(id) || [];
    consumers.forEach((consumerId) => {
      impactedEdges.push(`${consumerId}->${id}`);
      if (!visited.has(consumerId)) {
        visited.add(consumerId);
        queue.push({ id: consumerId, depth: depth + 1 });
      }
    });
  }

  return {
    rootCauseService: serviceMap.get(failedNodeId),
    totalImpactedCount: impactedNodes.length,
    impactedNodes,
    impactedEdges,
    teamsToPage: Array.from(teamsToPage),
  };
};

module.exports = { calculateBlastRadius };
