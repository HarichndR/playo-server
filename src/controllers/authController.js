const authService = require('../services/authService');

const setTokenCookies = (res, accessToken, refreshToken) => {
  res.cookie('accessToken', accessToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 15 * 60 * 1000, // 15 min
  });
  res.cookie('refreshToken', refreshToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
  });
};

// @POST /api/auth/register
exports.register = async (req, res, next) => {
  try {
    const user = await authService.registerUser(req.body);
    const { accessToken, refreshToken } = authService.generateTokens(user._id);
    await authService.updateUserRefreshToken(user._id, refreshToken);

    setTokenCookies(res, accessToken, refreshToken);
    res.status(201).json({
      success: true,
      message: 'Registered successfully',
      user: { _id: user._id, name: user.name, email: user.email, role: user.role, skillLevel: user.skillLevel },
      accessToken,
    });
  } catch (err) {
    if (err.message === 'Email already registered') {
      return res.status(400).json({ success: false, message: err.message });
    }
    next(err);
  }
};

// @POST /api/auth/login
exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const user = await authService.loginUser(email, password);
    const { accessToken, refreshToken } = authService.generateTokens(user._id);
    await authService.updateUserRefreshToken(user._id, refreshToken);

    setTokenCookies(res, accessToken, refreshToken);
    res.json({
      success: true,
      message: 'Login successful',
      user: { _id: user._id, name: user.name, email: user.email, role: user.role, avatar: user.avatar, skillLevel: user.skillLevel },
      accessToken,
    });
  } catch (err) {
    if (err.message === 'Invalid email or password' || err.message === 'Account deactivated') {
      return res.status(err.message === 'Account deactivated' ? 403 : 401).json({ success: false, message: err.message });
    }
    next(err);
  }
};

// @POST /api/auth/refresh
exports.refreshToken = async (req, res, next) => {
  try {
    const token = req.cookies?.refreshToken || req.body.refreshToken;
    if (!token) return res.status(401).json({ success: false, message: 'No refresh token' });

    const user = await authService.refreshUserToken(token);
    const { accessToken, refreshToken: newRefresh } = authService.generateTokens(user._id);
    await authService.updateUserRefreshToken(user._id, newRefresh);

    setTokenCookies(res, accessToken, newRefresh);
    res.json({ success: true, accessToken });
  } catch (err) {
    res.status(401).json({ success: false, message: 'Invalid refresh token' });
  }
};

// @POST /api/auth/logout
exports.logout = async (req, res, next) => {
  try {
    if (req.user) {
      await authService.updateUserRefreshToken(req.user._id, '');
    }
    res.clearCookie('accessToken');
    res.clearCookie('refreshToken');
    res.json({ success: true, message: 'Logged out successfully' });
  } catch (err) {
    next(err);
  }
};

// @GET /api/auth/me
exports.getMe = async (req, res) => {
  res.json({ success: true, user: req.user });
};
