const mongoose = require('mongoose');

const serviceNodeSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Service name is required'],
      unique: true,
      trim: true,
    },
    type: {
      type: String,
      enum: ['Frontend', 'Gateway', 'Microservice', 'Database', 'Queue/Cache'],
      default: 'Microservice',
    },
    repoUrl: {
      type: String,
      required: [true, 'Repository URL is required'],
      trim: true,
    },
    cloudResource: {
      type: String,
      required: [true, 'Cloud resource identifier is required'],
      trim: true,
    },
    ownerTeam: {
      type: String,
      required: [true, 'Owner team is required'],
      trim: true,
    },
    healthStatus: {
      type: String,
      enum: ['Healthy', 'Degraded', 'Down'],
      default: 'Healthy',
    },
    exposedEndpoints: [{ type: String, trim: true }],
    dependencies: [{ type: mongoose.Schema.Types.ObjectId, ref: 'ServiceNode' }],
    position: {
      x: { type: Number, default: 0 },
      y: { type: Number, default: 0 },
    },
  },
  { timestamps: true }
);

serviceNodeSchema.index({ type: 1 });
serviceNodeSchema.index({ healthStatus: 1 });
serviceNodeSchema.index({ ownerTeam: 1 });

module.exports = mongoose.model('ServiceNode', serviceNodeSchema);
