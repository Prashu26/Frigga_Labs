import {
  getUserProfile,
  loginUser,
  registerUser,
} from '../services/auth.service.js';

export async function register(request, response) {
  const result = await registerUser(request.validated.body);

  response.status(201).json({ success: true, data: result });
}

export async function login(request, response) {
  const result = await loginUser(request.validated.body);

  response.status(200).json({ success: true, data: result });
}

export async function getCurrentUser(request, response) {
  const user = await getUserProfile(request.user.id);

  response.status(200).json({ success: true, data: { user } });
}
