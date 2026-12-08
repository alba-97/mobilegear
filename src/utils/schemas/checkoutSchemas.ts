import * as Yup from "yup";

export const shippingAddressSchema = Yup.object({
  street: Yup.string().required("Street address is required"),
  city: Yup.string().required("City is required"),
  state: Yup.string().required("State is required"),
  zipCode: Yup.string().required("ZIP code is required"),
  country: Yup.string().required("Country is required"),
});

export const guestCheckoutSchema = shippingAddressSchema.shape({
  email: Yup.string()
    .trim()
    .required("Email is required")
    .email("Enter a valid email address")
    .max(254),
});
