// Sign in (by email) and registration.

document.getElementById('sign-in-button').onclick = async function () {
    const email = document.getElementById('signin-email').value.trim();
    if (!email) {
        showFeedback('sign-in-feedback', 'Error: Enter your email.', false);
        return;
    }
    try {
        const data = await api('/clients/signin', 'POST', { email: email });
        setClient(data.client);
        window.location.href = 'index.html';
    } catch (err) {
        showFeedback('sign-in-feedback', 'Error: ' + err.message, false);
    }
};

document.getElementById('register-button').onclick = async function () {
    const fields = {
        firstname:   document.getElementById('first-input').value.trim(),
        lastname:    document.getElementById('last-input').value.trim(),
        address:     document.getElementById('address-input').value.trim(),
        phonenumber: document.getElementById('phone-input').value.trim(),
        email:       document.getElementById('email-input').value.trim(),
        creditcard:  document.getElementById('card-input').value.trim()
    };
    if (Object.values(fields).some(v => v === '')) {
        showFeedback('register-feedback', 'Error: All fields are required.', false);
        return;
    }
    try {
        await api('/clients/register', 'POST', fields);
        showFeedback('register-feedback', 'Registered! You can now sign in with your email.', true);
        // clear the form and pre-fill the sign-in box
        document.getElementById('signin-email').value = fields.email;
        ['first-input', 'last-input', 'address-input', 'phone-input', 'email-input', 'card-input']
            .forEach(id => document.getElementById(id).value = '');
    } catch (err) {
        showFeedback('register-feedback', 'Error: ' + err.message, false);
    }
};
