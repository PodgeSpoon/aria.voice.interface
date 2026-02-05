/**
 * Aria's Main JavaScript
 */

document.addEventListener('DOMContentLoaded', () => {
    console.log('Aria loaded');
});

// Smooth scroll
document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', function(e) {
        e.preventDefault();
        const target = document.querySelector(this.getAttribute('href'));
        if (target) target.scrollIntoView({ behavior: 'smooth' });
    });
});

// Navbar scroll effect
const navbar = document.querySelector('.navbar');
if (navbar) {
    window.addEventListener('scroll', () => {
        navbar.style.boxShadow = window.pageYOffset > 50 ? 'var(--shadow-md)' : 'none';
    });
}

// Button hover effects
document.querySelectorAll('.btn').forEach(btn => {
    btn.addEventListener('mouseenter', function() { this.style.transform = 'translateY(-2px)'; });
    btn.addEventListener('mouseleave', function() { this.style.transform = 'translateY(0)'; });
});

console.log('Aria main JS loaded');
