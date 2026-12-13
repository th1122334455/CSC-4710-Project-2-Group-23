// Home page: show who is signed in.

const client = getClient();
if (client) {
    document.getElementById('signed-out').hidden = true;
    document.getElementById('signed-in').hidden = false;
    document.getElementById('welcome').textContent =
        'Signed in as ' + client.firstname + ' ' + client.lastname;
}

document.getElementById('signout-btn').onclick = function () {
    signOut();
    location.reload();
};
