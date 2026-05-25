const jwt = require('jsonwebtoken');
const User = require('../models/User');

exports.generateTokens = (userId) => {
  const accessToken = jwt.sign({ id: userId }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRE || '15m',
  });
  const refreshToken = jwt.sign({ id: userId }, process.env.JWT_REFRESH_SECRET, {
    expiresIn: process.env.JWT_REFRESH_EXPIRE || '7d',
  });
  return { accessToken, refreshToken };
};

exports.registerUser = async (userData) => {
  const { email } = userData;
  const existing = await User.findOne({ email });
  if (existing) throw new Error('Email already registered');

  return await User.create(userData);
};

exports.loginUser = async (email, password) => {
  const user = await User.findOne({ email }).select('+password +refreshToken');
  if (!user || !(await user.comparePassword(password))) {
    throw new Error('Invalid email or password');
  }
  if (!user.isActive) {
    throw new Error('Account deactivated');
  }
  return user;
};

exports.refreshUserToken = async (token) => {
  const decoded = jwt.verify(token, process.env.JWT_REFRESH_SECRET);
  const user = await User.findById(decoded.id).select('+refreshToken');
  if (!user || user.refreshToken !== token) {
    throw new Error('Invalid refresh token');
  }
  return user;
};

exports.updateUserRefreshToken = async (userId, token) => {
  return await User.findByIdAndUpdate(userId, { refreshToken: token }, { validateBeforeSave: false });
};
