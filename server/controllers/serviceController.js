const ServiceNode = require('../models/ServiceNode');
const { calculateBlastRadius } = require('../services/blastRadiusService');

const getAllServices = async (req, res, next) => {
  try {
    const services = await ServiceNode.find().populate('dependencies', 'name type healthStatus');
    res.status(200).json(services);
  } catch (err) {
    next(err);
  }
};

const createService = async (req, res, next) => {
  try {
    const service = await ServiceNode.create(req.body);
    res.status(201).json(service);
  } catch (err) {
    if (err.code === 11000) {
      res.status(400);
      return next(new Error('A service with this name already exists'));
    }
    res.status(400);
    next(err);
  }
};

const deleteService = async (req, res, next) => {
  try {
    const service = await ServiceNode.findById(req.params.id);
    if (!service) {
      res.status(404);
      return next(new Error('Service node not found'));
    }
    await ServiceNode.updateMany(
      { dependencies: req.params.id },
      { $pull: { dependencies: req.params.id } }
    );
    await service.deleteOne();
    res.status(200).json({ message: 'Service deleted', id: req.params.id });
  } catch (err) {
    next(err);
  }
};

const simulateFailure = async (req, res, next) => {
  try {
    const allServices = await ServiceNode.find();
    const report = calculateBlastRadius(allServices, req.params.id);
    if (!report.rootCauseService) {
      res.status(404);
      return next(new Error('Target service node not found'));
    }
    res.status(200).json(report);
  } catch (err) {
    next(err);
  }
};

const seedDemoTopology = async (req, res, next) => {
  try {
    await ServiceNode.deleteMany({});

    const postgres = await ServiceNode.create({
      name: 'postgres-primary',
      type: 'Database',
      repoUrl: 'https://github.com',
      cloudResource: 'AWS RDS PostgreSQL (Multi-AZ)',
      ownerTeam: 'Platform Data Team',
      exposedEndpoints: ['tcp://5432'],
      position: { x: 250, y: 420 },
    });

    const redis = await ServiceNode.create({
      name: 'redis-session-cache',
      type: 'Queue/Cache',
      repoUrl: 'https://github.com',
      cloudResource: 'AWS ElastiCache Redis 7',
      ownerTeam: 'Core Infra Team',
      exposedEndpoints: ['tcp://6379'],
      position: { x: 600, y: 420 },
    });

    const auth = await ServiceNode.create({
      name: 'auth-service',
      type: 'Microservice',
      repoUrl: 'https://github.com',
      cloudResource: 'EKS Pod (auth-ns)',
      ownerTeam: 'Identity & Security',
      exposedEndpoints: ['/api/v1/auth/login', '/api/v1/auth/verify'],
      dependencies: [postgres._id, redis._id],
      position: { x: 150, y: 260 },
    });

    const payments = await ServiceNode.create({
      name: 'payments-service',
      type: 'Microservice',
      repoUrl: 'https://github.com',
      cloudResource: 'EKS Pod (billing-ns)',
      ownerTeam: 'FinTech Core',
      exposedEndpoints: ['/api/v1/payments/charge', '/api/v1/payments/refund'],
      dependencies: [postgres._id, auth._id],
      position: { x: 450, y: 260 },
    });

    const notifications = await ServiceNode.create({
      name: 'notification-worker',
      type: 'Microservice',
      repoUrl: 'https://github.com',
      cloudResource: 'AWS Lambda Consumer',
      ownerTeam: 'Growth & Comms',
      exposedEndpoints: ['/events/send-receipt'],
      dependencies: [redis._id],
      position: { x: 750, y: 260 },
    });

    const gateway = await ServiceNode.create({
      name: 'api-gateway',
      type: 'Gateway',
      repoUrl: 'https://github.com',
      cloudResource: 'AWS ALB + Kong Ingress',
      ownerTeam: 'Edge Networking',
      exposedEndpoints: ['/v1/*'],
      dependencies: [auth._id, payments._id, notifications._id],
      position: { x: 450, y: 130 },
    });

    await ServiceNode.create({
      name: 'web-dashboard-ui',
      type: 'Frontend',
      repoUrl: 'https://github.com',
      cloudResource: 'Vercel Edge / CloudFront',
      ownerTeam: 'Frontend Experience',
      exposedEndpoints: ['https://example.com'],
      dependencies: [gateway._id],
      position: { x: 450, y: 10 },
    });

    const populated = await ServiceNode.find().populate('dependencies', 'name type healthStatus');
    res.status(201).json(populated);
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getAllServices,
  createService,
  deleteService,
  simulateFailure,
  seedDemoTopology,
};
