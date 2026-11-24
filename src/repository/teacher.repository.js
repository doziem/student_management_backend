const SELECT_TEACHER = `
  SELECT t.id, t.user_id, t.staff_no, t.first_name, t.last_name, t.phone, t.qualification,
  u.email, u.is_active
  FROM teachers t JOIN users u ON u.id = t.user_id`;

module.exports = { SELECT_TEACHER };
