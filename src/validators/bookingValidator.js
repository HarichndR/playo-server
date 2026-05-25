const validateCreateBooking = (req, res, next) => {
  const { venueId, courtId, sport, date, startTime, endTime, duration } = req.body;
  
  if (!venueId || !courtId || !sport || !date || !startTime || !endTime || !duration) {
    return res.status(400).json({ 
      success: false, 
      message: 'All booking details (venue, court, sport, date, time, duration) are required' 
    });
  }
  
  next();
};

const validateVerifyPayment = (req, res, next) => {
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature, bookingId } = req.body;
  
  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature || !bookingId) {
    return res.status(400).json({ 
      success: false, 
      message: 'Payment verification details are incomplete' 
    });
  }
  
  next();
};

module.exports = {
  validateCreateBooking,
  validateVerifyPayment
};
