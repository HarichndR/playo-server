const Staff = require('../models/Staff');
const User = require('../models/User');

// Retrieve all staff members with fully populated user records
exports.getStaffList = async (req, res, next) => {
  try {
    const staffMembers = await Staff.find({}).populate('user', 'name email role');
    res.json({ success: true, staff: staffMembers });
  } catch (err) {
    next(err);
  }
};

// Add or update permissions for a staff member
exports.upsertStaff = async (req, res, next) => {
  try {
    const { userId, permissions, isActive, createAccount, name, email, phone, password } = req.body;

    let targetUserId = userId;

    if (createAccount) {
      if (!name || !email || !password) {
        return res.status(400).json({ success: false, message: 'Name, email, and password are required' });
      }

      // Check if user already exists
      const existingUser = await User.findOne({ email });
      if (existingUser) {
        return res.status(400).json({ success: false, message: 'User account with this email already exists' });
      }

      // Create new user account
      const newUser = await User.create({
        name,
        email,
        phone,
        password,
        role: 'user'
      });

      targetUserId = newUser._id;
    } else {
      if (!targetUserId) {
        return res.status(400).json({ success: false, message: 'User ID is required' });
      }
      
      const user = await User.findById(targetUserId);
      if (!user) {
        return res.status(404).json({ success: false, message: 'Associated athlete not found' });
      }
    }

    // Try finding existing staff, or create a new one
    let staff = await Staff.findOne({ user: targetUserId });
    if (staff) {
      if (permissions !== undefined) staff.permissions = permissions;
      if (isActive !== undefined) staff.isActive = isActive;
      await staff.save();
    } else {
      staff = await Staff.create({
        user: targetUserId,
        permissions: permissions || [],
        isActive: isActive !== undefined ? isActive : true,
      });
    }

    // Return the populated staff record
    await staff.populate('user', 'name email role');

    res.json({
      success: true,
      message: 'Staff permissions updated successfully',
      staff,
    });
  } catch (err) {
    next(err);
  }
};

// Restore staff user password
exports.resetStaffPassword = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { newPassword } = req.body;

    if (!newPassword || newPassword.length < 6) {
      return res.status(400).json({ success: false, message: 'Password must be at least 6 characters' });
    }

    const staff = await Staff.findById(id);
    if (!staff) {
      return res.status(404).json({ success: false, message: 'Staff record not found' });
    }

    const user = await User.findById(staff.user);
    if (!user) {
      return res.status(404).json({ success: false, message: 'Associated user account not found' });
    }

    user.password = newPassword;
    await user.save();

    res.json({ success: true, message: 'Staff password restored successfully!' });
  } catch (err) {
    next(err);
  }
};

// Remove staff privileges
exports.deleteStaff = async (req, res, next) => {
  try {
    const { id } = req.params;
    const staff = await Staff.findByIdAndDelete(id);
    if (!staff) {
      return res.status(404).json({ success: false, message: 'Staff record not found' });
    }
    res.json({ success: true, message: 'Staff access removed successfully' });
  } catch (err) {
    next(err);
  }
};
